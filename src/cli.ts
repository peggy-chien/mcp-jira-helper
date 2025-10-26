import { Command } from 'commander';
import chalk from 'chalk';
import dayjs from 'dayjs';
import { Config } from './config.js';
import { addRemoteLink, addWorklog, comment, searchIssues, transition } from './jira.js';
import { WorkSession, loadSession, saveSession, nowISO, todayStr, roundSeconds, humanize } from './session.js';

const program = new Command();
program.name('mcp-jira').description('Jira helper for worklog & transitions').version('1.0.0');

async function ensureCrossDayClosure(s: WorkSession | null) {
  if (!s) return s;
  const today = todayStr();
  if (s.day !== today) {
    // close yesterday at 23:59 if running
    if (s.status === 'running' && s.lastTickAt) {
      const end = dayjs().startOf('day'); // 00:00 today
      const last = dayjs(s.lastTickAt);
      const inc = end.diff(last, 'second');
      s.accumulatedSec += Math.max(0, inc);
    }
    const rounded = roundSeconds(s.accumulatedSec, s.roundingMin);
    if (rounded > 0) {
      const started = dayjs(s.startedAt).toDate().toISOString();
      await addWorklog(s.issueKey, { timeSpentSeconds: rounded, started, comment: 'Auto close (cross-day)' });
      console.log(chalk.green(`✔ Auto-logged ${humanize(rounded)} for ${s.issueKey} (yesterday)`));
    }
    // reset for today (idle)
    return null;
  }
  return s;
}

program
  .command('start')
  .argument('<issueKey>')
  .option('-t, --to <status>', 'target status', 'In Progress')
  .action(async (issueKey, opts) => {
    let s = await loadSession();
    s = await ensureCrossDayClosure(s);

    if (s && s.status === 'running' && s.issueKey === issueKey) {
      console.log(chalk.yellow(`Already running on ${issueKey}`));
      return;
    }
    if (s && s.status === 'running' && s.issueKey !== issueKey) {
      console.log(chalk.yellow(`Pausing ${s.issueKey} and switching to ${issueKey}`));
      // pause old
      const inc = dayjs().diff(dayjs(s.lastTickAt), 'second');
      s.accumulatedSec += Math.max(0, inc);
      s.status = 'paused';
      await saveSession(s);
    }

    try {
      await transition(issueKey, opts.to);
      await comment(issueKey, `Start dev at ${dayjs().format('HH:mm')}`);
      const ns: WorkSession = {
        issueKey,
        startedAt: nowISO(),
        accumulatedSec: 0,
        status: 'running',
        lastTickAt: nowISO(),
        day: todayStr(),
        roundingMin: Config.roundingMin,
      };
      await saveSession(ns);
      console.log(chalk.green(`✔ ${issueKey} → ${opts.to}. Timer started.`));
    } catch (e: any) {
      console.error(chalk.red(e.message));
    }
  });

program
  .command('pause')
  .action(async () => {
    const s = await loadSession();
    if (!s || s.status !== 'running' || !s.lastTickAt) {
      console.log(chalk.yellow('No running session.'));
      return;
    }
    const inc = dayjs().diff(dayjs(s.lastTickAt), 'second');
    s.accumulatedSec += Math.max(0, inc);
    s.status = 'paused';
    delete s.lastTickAt;
    await saveSession(s);
    console.log(chalk.green(`✔ Paused ${s.issueKey}. Accumulated ${humanize(s.accumulatedSec)}.`));
  });

program
  .command('resume')
  .action(async () => {
    const s = await loadSession();
    if (!s || s.status !== 'paused') {
      console.log(chalk.yellow('No paused session.'));
      return;
    }
    s.status = 'running';
    s.lastTickAt = nowISO();
    await saveSession(s);
    console.log(chalk.green(`✔ Resumed ${s.issueKey}.`));
  });

program
  .command('log')
  .argument('<issueKey>')
  .argument('<timeSpent>')
  .argument('[comment...]')
  .action(async (issueKey, timeSpent, commentWords) => {
    const body = (commentWords ?? []).join(' ') || undefined;
    await addWorklog(issueKey, { timeSpent, comment: body });
    console.log(chalk.green(`✔ Logged ${timeSpent} to ${issueKey}${body?` – ${body}`:''}`));
  });

program
  .command('stop')
  .option('--pr <url>', 'attach PR URL')
  .option('--to <status>', 'target status on stop', 'Verification')
  .action(async (opts) => {
    let s = await loadSession();
    s = await ensureCrossDayClosure(s);

    if (!s || (s.status !== 'running' && s.status !== 'paused')) {
      console.log(chalk.yellow('No active session.'));
      return;
    }
    // finalize seconds
    if (s.status === 'running' && s.lastTickAt) {
      const inc = dayjs().diff(dayjs(s.lastTickAt), 'second');
      s.accumulatedSec += Math.max(0, inc);
    }
    const rounded = roundSeconds(s.accumulatedSec, s.roundingMin);
    if (rounded > 0) {
      await addWorklog(s.issueKey, {
        timeSpentSeconds: rounded,
        started: s.startedAt,
        comment: 'Auto logged via CLI',
      });
      console.log(chalk.green(`✔ Logged ${humanize(rounded)} to ${s.issueKey}`));
    } else {
      console.log(chalk.yellow('Nothing to log (0 min).'));
    }

    if (opts.pr) {
      await addRemoteLink(s.issueKey, opts.pr, 'Pull Request', 'Linked by CLI');
      console.log(chalk.green('✔ PR linked'));
    }
    try {
      await transition(s.issueKey, opts.to);
      await comment(s.issueKey, `Dev finished at ${dayjs().format('HH:mm')}, spent ${humanize(rounded)}.`);
      console.log(chalk.green(`✔ ${s.issueKey} → ${opts.to}`));
    } catch (e: any) {
      console.log(chalk.yellow(`Transition/comment skipped: ${e.message}`));
    }
    await saveSession(null);
  });

program
  .command('status')
  .action(async () => {
    const s = await loadSession();
    if (!s) return console.log(chalk.gray('Idle. No active session.'));
    const running = s.status === 'running';
    const now = dayjs();
    const acc = running && s.lastTickAt ? s.accumulatedSec + Math.max(0, now.diff(dayjs(s.lastTickAt), 'second')) : s.accumulatedSec;
    console.log(chalk.cyan(`Issue: ${s.issueKey}\nStatus: ${s.status}\nSince: ${dayjs(s.startedAt).format('YYYY-MM-DD HH:mm')}\nToday: ${humanize(acc)} (round ${s.roundingMin}m)`));
  });

program.parseAsync(process.argv);

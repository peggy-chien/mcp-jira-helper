import axios from 'axios';
import { Config } from './config.js';

const api = axios.create({
  baseURL: `${Config.baseURL}/rest/api/3`,
  auth: { username: Config.email, password: Config.token },
  headers: { 'Content-Type': 'application/json' },
});

export type IssueSummary = { key: string; summary: string; status: string };

export async function searchIssues(jql: string, fields = ['summary','status']) {
  const { data } = await api.get('/search', { params: { jql, fields: fields.join(','), maxResults: 50 } });
  return data.issues.map((i: any) => ({
    key: i.key,
    summary: i.fields.summary,
    status: i.fields.status?.name,
  })) as IssueSummary[];
}

export async function listTransitions(issueKey: string) {
  const { data } = await api.get(`/issue/${issueKey}/transitions`);
  return data.transitions as Array<{ id: string; name: string }>;
}

export async function transition(issueKey: string, toName: string) {
  const transitions = await listTransitions(issueKey);
  const match = transitions.find(t => t.name.toLowerCase() === toName.toLowerCase());
  if (!match) throw new Error(`Transition "${toName}" not available. Options: ${transitions.map(t=>t.name).join(', ')}`);
  await api.post(`/issue/${issueKey}/transitions`, { transition: { id: match.id } });
}

export async function comment(issueKey: string, body: string) {
  await api.post(`/issue/${issueKey}/comment`, { body });
}

export async function addRemoteLink(issueKey: string, url: string, title?: string, summary?: string) {
  await api.post(`/issue/${issueKey}/remotelink`, {
    object: { url, title: title ?? url, summary }
  });
}

export async function addWorklog(issueKey: string, opts: { timeSpent?: string; timeSpentSeconds?: number; started?: string; comment?: string }) {
  await api.post(`/issue/${issueKey}/worklog`, opts);
}

export async function myTodayWorklogsJQL() {
  // You can refine with a dedicated reporting add-on; Jira JQL filters by date on issues, not per worklog row via REST v3.
  // A pragmatic approach: query issues updated today; then fetch worklogs and filter locally if needed.
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth()+1).padStart(2,'0');
  const d = String(today.getDate()).padStart(2,'0');
  const jql = `assignee = currentUser() AND worklogDate = ${y}-${m}-${d}`; // Supported in Cloud for JQL search
  return jql;
}

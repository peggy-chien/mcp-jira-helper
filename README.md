# MCP Jira Helper

A CLI tool for managing Jira work sessions, worklogs, and issue transitions. Built with Node.js and TypeScript.

## Features

- **Work Session Management**: Start, pause, resume, and stop work sessions with automatic time tracking
- **Automatic Worklog**: Automatically logs time to Jira issues with configurable rounding
- **Issue Transitions**: Transition issues between states (e.g., To Do → In Progress → Verification)
- **Comments & Links**: Add comments and remote links (like PR URLs) to issues
- **Cross-day Handling**: Automatically handles work sessions that span multiple days
- **Manual Worklog**: Add manual worklog entries for meetings or other activities

## Prerequisites

- Node.js ≥ 18
- Jira Cloud API Token
- Your Jira base URL (e.g., `https://your-org.atlassian.net`)

## Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment**:
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` with your Jira credentials:
   ```
   JIRA_BASE_URL=https://your-org.atlassian.net
   JIRA_EMAIL=you@example.com
   JIRA_API_TOKEN=your_api_token_here
   TZ=Asia/Taipei
   ROUNDING_MIN=5
   ```

3. **Get your Jira API Token**:
   - Go to https://id.atlassian.com/manage-profile/security/api-tokens
   - Create a new API token
   - Copy your email and the generated token to `.env`

## Usage

### Development Mode
```bash
npm run dev -- <command>
```

### Production Mode
```bash
npm run build
npm start <command>
```

## Commands

### Start a Work Session
```bash
npm run dev -- start ABC-123
npm run dev -- start ABC-123 --to "In Progress"
```
- Transitions the issue to the specified status (default: "In Progress")
- Adds a start comment
- Begins time tracking

### Pause/Resume Work Session
```bash
npm run dev -- pause
npm run dev -- resume
```
- Pause: Stops the timer and saves accumulated time
- Resume: Restarts the timer from where you left off

### Stop Work Session
```bash
npm run dev -- stop
npm run dev -- stop --pr https://github.com/org/repo/pull/123
npm run dev -- stop --to Verification --pr https://github.com/org/repo/pull/123
```
- Logs accumulated time to the issue
- Optionally links a PR URL
- Transitions to specified status (default: "Verification")
- Adds a completion comment

### Manual Worklog Entry
```bash
npm run dev -- log ABC-123 "2h 30m" "Daily standup meeting"
npm run dev -- log ABC-123 "45m" "Code review"
```

### Check Status
```bash
npm run dev -- status
```
Shows current session status and accumulated time.

## Configuration

### Environment Variables

- `JIRA_BASE_URL`: Your Jira instance URL
- `JIRA_EMAIL`: Your Atlassian account email
- `JIRA_API_TOKEN`: Your API token
- `TZ`: Timezone (optional, defaults to system timezone)
- `ROUNDING_MIN`: Time rounding in minutes (5, 10, or 15)

### Session Storage

Work sessions are stored in `.sessions/work_session.json`. This file:
- Persists across terminal sessions
- Handles cross-day work automatically
- Stores accumulated time and session state

## Common JQL Queries

Use these JQL queries in Jira to find relevant issues:

- **My in-progress issues**: `assignee = currentUser() AND statusCategory = "In Progress" ORDER BY updated DESC`
- **My backlog**: `assignee = currentUser() AND statusCategory = "To Do" ORDER BY updated ASC`
- **Today's worklogs**: `worklogAuthor = currentUser() AND worklogDate = startOfDay()`

## Troubleshooting

### Authentication Issues
- Verify your email and API token in `.env`
- Ensure the API token has necessary permissions

### Transition Errors
- Check available transitions: The tool will show available options if a transition fails
- Ensure you have permission to transition the issue

### Time Zone Issues
- Set `TZ` environment variable to your local timezone
- Jira expects ISO timestamps with proper timezone information

## Project Structure

```
src/
├── cli.ts          # CLI command definitions
├── config.ts       # Environment configuration
├── jira.ts         # Jira REST API client
└── session.ts      # Work session management
```

## Security Notes

- Never commit `.env` file to version control
- API tokens should be kept secure
- The `.sessions` directory contains local session data

## License

ISC
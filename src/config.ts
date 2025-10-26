import 'dotenv/config';

export const Config = {
  baseURL: process.env.JIRA_BASE_URL!,
  email: process.env.JIRA_EMAIL!,
  token: process.env.JIRA_API_TOKEN!,
  roundingMin: Number(process.env.ROUNDING_MIN ?? 5),
};

if (!Config.baseURL || !Config.email || !Config.token) {
  throw new Error('Missing JIRA_BASE_URL / JIRA_EMAIL / JIRA_API_TOKEN');
}

from datetime import datetime, timezone
from typing import Optional

from jira import JIRA, JIRAError
from loguru import logger

from config.settings import get_settings
from data_engineering.schemas.raw_schemas import JiraTicket


def _parse_jira_timestamp(raw_ts: str) -> datetime:
    """Parse Jira ISO timestamp into a UTC-aware datetime."""
    if len(raw_ts) >= 24 and raw_ts[19] == "." and (raw_ts[23] in ("+", "-") or raw_ts.endswith("Z")):
        try:
            return datetime.strptime(raw_ts[:28], "%Y-%m-%dT%H:%M:%S.%f%z").astimezone(timezone.utc)
        except ValueError:
            pass
    return datetime.strptime(raw_ts[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc)


class JiraConnector:
    def __init__(self):
        self._settings = get_settings()
        self.client = JIRA(
            server=self._settings.jira_server,
            basic_auth=(self._settings.jira_email, self._settings.jira_api_token),
        )

    def fetch_tickets(
        self,
        project_key: Optional[str] = None,
        since_date: Optional[str] = None,   # Format: "2023-01-01"
    ) -> list[JiraTicket]:
        """Fetch Jira issues and their comment history with pagination."""
        project = project_key or self._settings.jira_project_key
        jql = f"project = {project} ORDER BY created ASC"
        if since_date:
            # Validate date format before interpolating into JQL
            datetime.strptime(since_date, "%Y-%m-%d")
            jql = f"project = {project} AND created >= '{since_date}' ORDER BY created ASC"

        tickets: list[JiraTicket] = []
        start_at = 0
        page_size = 100

        try:
            while True:
                issues = self.client.search_issues(
                    jql,
                    startAt=start_at,
                    maxResults=page_size,
                    fields="summary,description,comment,status,priority,labels,creator,created",
                )
                if not issues:
                    break

                for issue in issues:
                    content_parts = [
                        f"[{issue.key}] {issue.fields.summary}",
                        issue.fields.description or "",
                    ]

                    comments = getattr(getattr(issue.fields, "comment", None), "comments", []) or []
                    for comment in comments:
                        author_name = getattr(getattr(comment, "author", None), "displayName", None) or "unknown"
                        created_date = (getattr(comment, "created", "") or "")[:10]
                        content_parts.append(
                            f"[Comment by {author_name} on {created_date}]: {comment.body}"
                        )

                    creator_name = getattr(getattr(issue.fields, "creator", None), "displayName", None) or "unknown"
                    tickets.append(JiraTicket(
                        id=f"jira_{issue.key}",
                        timestamp=_parse_jira_timestamp(issue.fields.created),
                        author=creator_name,
                        content="\n".join(filter(None, content_parts)),
                        ticket_key=issue.key,
                        summary=issue.fields.summary,
                        status=issue.fields.status.name,
                        priority=getattr(issue.fields.priority, "name", None),
                        labels=issue.fields.labels or [],
                        metadata={"jira_url": f"{self._settings.jira_server}/browse/{issue.key}"},
                    ))

                if len(issues) < page_size:
                    break
                start_at += len(issues)

        except JIRAError as e:
            logger.error(f"Jira error: {e.text}")
            raise

        logger.info(f"✅ Fetched {len(tickets)} tickets from project {project}")
        return tickets

from jira import JIRA, JIRAError
from datetime import datetime
from loguru import logger
from config.settings import get_settings
from data_engineering.schemas.raw_schemas import JiraTicket

settings = get_settings()


class JiraConnector:
    def __init__(self):
        self.client = JIRA(
            server=settings.jira_server,
            basic_auth=(settings.jira_email, settings.jira_api_token)
        )

    def fetch_tickets(
        self,
        project_key: str = None,
        since_date: str = None   # Format: "2023-01-01"
    ) -> list[JiraTicket]:
        """Fetch Jira issues and their comment history"""
        project = project_key or settings.jira_project_key
        jql = f"project = {project} ORDER BY created ASC"
        if since_date:
            jql = f"project = {project} AND created >= '{since_date}' ORDER BY created ASC"

        tickets = []

        try:
            issues = self.client.search_issues(
                jql,
                maxResults=500,
                fields="summary,description,comment,status,priority,labels,creator,created"
            )

            for issue in issues:
                # Build content from description + all comments
                content_parts = [
                    f"[{issue.key}] {issue.fields.summary}",
                    issue.fields.description or ""
                ]

                for comment in issue.fields.comment.comments:
                    content_parts.append(
                        f"[Comment by {comment.author.displayName} "
                        f"on {comment.created[:10]}]: {comment.body}"
                    )

                tickets.append(JiraTicket(
                    id=f"jira_{issue.key}",
                    timestamp=datetime.strptime(
                        issue.fields.created[:19], "%Y-%m-%dT%H:%M:%S"
                    ),
                    author=issue.fields.creator.displayName,
                    content="\n".join(filter(None, content_parts)),
                    ticket_key=issue.key,
                    summary=issue.fields.summary,
                    status=issue.fields.status.name,
                    priority=getattr(issue.fields.priority, "name", None),
                    labels=issue.fields.labels,
                    metadata={"jira_url": f"{settings.jira_server}/browse/{issue.key}"}
                ))

        except JIRAError as e:
            logger.error(f"Jira error: {e.text}")
            raise

        logger.info(f"✅ Fetched {len(tickets)} tickets from project {project}")
        return tickets

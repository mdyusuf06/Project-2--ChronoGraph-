from datetime import datetime, timezone
from typing import Optional

from github import Github, GithubException
from loguru import logger

from config.settings import get_settings
from data_engineering.schemas.raw_schemas import GitHubPR


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """Normalize naive datetimes to UTC so comparisons never raise TypeError."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class GitHubConnector:
    def __init__(self):
        settings = get_settings()
        self._repo_name = settings.github_repo
        self.client = Github(settings.github_token)
        self.repo = self.client.get_repo(self._repo_name)

    def fetch_pull_requests(
        self,
        state: str = "closed",
        since: Optional[datetime] = None,
    ) -> list[GitHubPR]:
        """Fetch PRs and their review comments for triple extraction."""
        prs: list[GitHubPR] = []
        since_utc = _ensure_utc(since)

        try:
            for pr in self.repo.get_pulls(state=state, sort="updated", direction="desc"):
                updated_at = _ensure_utc(pr.updated_at)
                if since_utc and updated_at and updated_at < since_utc:
                    break

                # Build rich content block from PR title + body + review comments
                content_parts = [
                    f"PR #{pr.number}: {pr.title}",
                    pr.body or "",
                ]

                # Include review comments — rich source of engineering debates
                for review in pr.get_reviews():
                    if review.body:
                        reviewer = review.user.login if review.user else "unknown"
                        content_parts.append(f"[Review by {reviewer}]: {review.body}")
                for comment in pr.get_issue_comments():
                    commenter = comment.user.login if comment.user else "unknown"
                    content_parts.append(f"[Comment by {commenter}]: {comment.body}")

                prs.append(GitHubPR(
                    id=f"github_pr_{pr.number}",
                    timestamp=_ensure_utc(pr.created_at) or datetime.now(timezone.utc),
                    author=pr.user.login if pr.user else "unknown",
                    content="\n".join(filter(None, content_parts)),
                    pr_number=pr.number,
                    pr_title=pr.title,
                    repo=self._repo_name,
                    state=pr.state,
                    merged_at=_ensure_utc(pr.merged_at),
                    metadata={
                        "labels": [label.name for label in pr.labels],
                        "changed_files": pr.changed_files,
                        "additions": pr.additions,
                        "deletions": pr.deletions,
                    },
                ))

        except GithubException as e:
            logger.error(f"GitHub API error: {e}")
            raise

        logger.info(f"✅ Fetched {len(prs)} PRs from {self._repo_name}")
        return prs

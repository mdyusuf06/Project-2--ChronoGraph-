from github import Github, GithubException
from datetime import datetime
from loguru import logger
from config.settings import get_settings
from data_engineering.schemas.raw_schemas import GitHubPR

settings = get_settings()


class GitHubConnector:
    def __init__(self):
        self.client = Github(settings.github_token)
        self.repo = self.client.get_repo(settings.github_repo)

    def fetch_pull_requests(
        self,
        state: str = "closed",
        since: datetime = None
    ) -> list[GitHubPR]:
        """Fetch PRs and their review comments for triple extraction"""
        prs = []

        try:
            for pr in self.repo.get_pulls(state=state, sort="updated", direction="desc"):
                # Time-scoped filtering
                if since and pr.updated_at < since:
                    break

                # Build rich content block from PR title + body + review comments
                content_parts = [
                    f"PR #{pr.number}: {pr.title}",
                    pr.body or "",
                ]

                # Include review comments — rich source of engineering debates
                for review in pr.get_reviews():
                    if review.body:
                        content_parts.append(
                            f"[Review by {review.user.login}]: {review.body}"
                        )
                for comment in pr.get_issue_comments():
                    content_parts.append(
                        f"[Comment by {comment.user.login}]: {comment.body}"
                    )

                prs.append(GitHubPR(
                    id=f"github_pr_{pr.number}",
                    timestamp=pr.created_at,
                    author=pr.user.login,
                    content="\n".join(filter(None, content_parts)),
                    pr_number=pr.number,
                    pr_title=pr.title,
                    repo=settings.github_repo,
                    state=pr.state,
                    merged_at=pr.merged_at,
                    metadata={
                        "labels": [l.name for l in pr.labels],
                        "changed_files": pr.changed_files,
                        "additions": pr.additions,
                        "deletions": pr.deletions
                    }
                ))

        except GithubException as e:
            logger.error(f"GitHub API error: {e}")
            raise

        logger.info(f"✅ Fetched {len(prs)} PRs from {settings.github_repo}")
        return prs

export function buildVersion(commit?: string, version?: string): string {
  if (!commit) return 'dev'
  const shortCommit = commit.slice(0, 7)
  return version ? version + ' · ' + shortCommit : shortCommit
}

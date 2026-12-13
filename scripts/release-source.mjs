import { execFileSync } from 'node:child_process';

export function checkReleaseSource(cwd, { publish = false, expected } = {}) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const branch = git('branch', '--show-current');
  if (!branch || branch === 'push_remote') throw new Error('Use a source branch, normally main.');
  if (git('status', '--porcelain')) throw new Error('Commit development changes before release.');
  // Query the server each time. A cached origin/main can be stale even after a successful build.
  const remote = git('ls-remote', '--exit-code', 'origin', 'refs/heads/main').split(/\s+/)[0];
  const head = git('rev-parse', 'HEAD');
  if (expected && head !== expected) throw new Error('Source changed. Rebuild and preview again.');
  if (head !== remote) {
    if (publish) throw new Error('Publish requires HEAD to match remote main. Rebase, fast-forward main and push it first.');
    git('fetch', '--no-tags', 'origin', 'refs/heads/main:refs/remotes/origin/main');
    if (remote !== git('rev-parse', 'origin/main') ||
        git('rev-list', '--count', 'HEAD..origin/main') !== '0' ||
        git('rev-list', '--merges', 'origin/main..HEAD')) {
      throw new Error('Run git fetch origin and git rebase origin/main before building. Keep local commits linear.');
    }
  }
  return head;
}

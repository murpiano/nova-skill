import { execFileSync } from 'node:child_process'

const { PAGE_URL, GITHUB_SHA, GITHUB_REPOSITORY } = process.env
if (!PAGE_URL || !GITHUB_SHA || !GITHUB_REPOSITORY)
  throw new Error('Missing deployment context')
let verified = false
for (let attempt = 0; attempt < 12; attempt++) {
  try {
    const response = await fetch(
      new URL(`build.json?revision=${GITHUB_SHA}`, PAGE_URL),
      { signal: AbortSignal.timeout(10000) },
    )
    if (response.ok && (await response.json()).sha === GITHUB_SHA) {
      verified = true
      break
    }
  } catch {
    /* Retry while the new revision propagates. */
  }
  await new Promise((resolve) => setTimeout(resolve, 5000))
}
if (!verified)
  throw new Error(
    'The public site does not serve the expected revision. Deployment history was preserved.',
  )
const endpoint = `repos/${GITHUB_REPOSITORY}/deployments`
const deployments = JSON.parse(
  execFileSync(
    'gh',
    ['api', `${endpoint}?environment=github-pages&per_page=100`],
    { encoding: 'utf8' },
  ),
)
const current = deployments.find((deployment) => deployment.sha === GITHUB_SHA)
if (!current)
  throw new Error(
    'Cannot identify the current deployment. History was preserved.',
  )
for (const deployment of deployments) {
  if (
    deployment.id === current.id ||
    deployment.created_at > current.created_at
  )
    continue
  execFileSync(
    'gh',
    [
      'api',
      `${endpoint}/${deployment.id}/statuses`,
      '-X',
      'POST',
      '-f',
      'state=inactive',
    ],
    { stdio: 'ignore' },
  )
  execFileSync('gh', ['api', `${endpoint}/${deployment.id}`, '-X', 'DELETE'], {
    stdio: 'ignore',
  })
}
console.log(`Verified ${GITHUB_SHA}. Current deployment: ${current.id}.`)

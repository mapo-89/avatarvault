import { execFileSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { latestExactRun } from './ci.mjs'
import { config, git, isMain } from './release.mjs'

export function successfulMainCi(settings, sha, execute = execFileSync) {
    const workflow = settings.branch_workflow
    const repo = workflow?.prepare_ci?.repository
    const required = workflow?.publish_ci?.workflows
    if (settings.hosting !== 'github' || !/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')
        || !/^[a-f0-9]{40}$/.test(sha) || !Array.isArray(required) || !required.length
        || required.some(name => !/^[\w.-]+\.ya?ml$/.test(name))) throw new Error('Configure exact main push CI requirements')
    return required.every(name => {
        const runs = JSON.parse(execute('gh', ['run', 'list', '--repo', repo, '--workflow', name,
            '--branch', workflow.main, '--commit', sha, '--event', 'push', '--limit', '100',
            '--json', 'number,headSha,headBranch,event,status,conclusion'], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], timeout: 30000 }))
        const latest = latestExactRun(runs, workflow.main, sha, 'push')
        return latest?.status === 'completed' && latest.conclusion === 'success'
    })
}

if (isMain(import.meta.url)) {
    try {
        const settings = config()
        const sha = process.env.RELEASE_SHA
        if (sha !== git('rev-parse', 'HEAD')) throw new Error('Release checkout differs from expected main merge')
        for (let attempt = 0; attempt < 30; attempt++) {
            if (successfulMainCi(settings, sha)) { console.log('Exact main push CI verified.'); break }
            if (attempt === 29) throw new Error('Exact main push CI is missing, pending or failed; retry publication only after success.')
            await delay(20000)
        }
    } catch (error) { console.error(error.message); process.exitCode = 1 }
}

import assert from 'node:assert/strict'
import test from 'node:test'
import { successfulMainCi } from './publish-ci.mjs'
const sha = 'a'.repeat(40)
const settings = { hosting: 'github', branch_workflow: { main: 'main', prepare_ci: { repository: 'owner/avatarvault' }, publish_ci: { workflows: ['ci.yml', 'release-policy.yml'] } } }
const success = { number: 1, headSha: sha, headBranch: 'main', event: 'push', status: 'completed', conclusion: 'success' }
test('publication requires both current main push workflows', () => {
    const calls = []
    assert.equal(successfulMainCi(settings, sha, (_command, args) => { calls.push(args); return JSON.stringify([success]) }), true)
    assert.equal(calls.length, 2)
    assert.ok(calls.every(args => args.includes(sha) && args.includes('push') && args.includes('owner/avatarvault')))
    for (const state of [{...success, conclusion: 'failure'}, {...success, status: 'queued'}, {...success, headSha: 'b'.repeat(40)}, {...success, event: 'pull_request'}]) {
        assert.equal(successfulMainCi(settings, sha, (_command, args) => JSON.stringify(args.includes('release-policy.yml') ? [state] : [success])), false)
    }
    assert.equal(successfulMainCi(settings, sha, () => JSON.stringify([success, {...success, number: 2, conclusion: 'failure'}])), false)
    assert.equal(successfulMainCi(settings, sha, () => JSON.stringify([{...success, conclusion: 'cancelled'}, {...success, number: 2}])), true)
    assert.throws(() => successfulMainCi({...settings, branch_workflow: {...settings.branch_workflow, publish_ci: {workflows: []}}}, sha), /Configure/)
})

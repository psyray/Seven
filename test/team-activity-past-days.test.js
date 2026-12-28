"use strict"
/**
 * HTB's team/activity cache is unreliable per `n_past_days` value: `n_past_days=1` has
 * been served stale, and in November 2026 `n_past_days=2` returned an empty list while
 * 1/3/7/31 all contained the same recent own. The fallback must query several windows
 * and merge them instead of trusting a single bucket.
 * Run: npm run test:team-activity-past-days
 */
const assert = require("assert")
const { HtbApiConnector } = require("../modules/htb-api.js")

async function run() {
	const api = new HtbApiConnector()
	const now = Date.now()
	const own = (offsetSeconds = 60) => ({
		user: { id: 376729, name: "psyray" },
		object_type: "machine",
		name: "Facts",
		type: "root",
		date: new Date(now - offsetSeconds * 1000).toISOString(),
		first_blood: false,
	})

	let requested = []
	api.getTeamActivity = async (teamId, { nPastDays } = {}) => {
		requested.push(nPastDays)
		return [own()]
	}

	const items = await api.getRecentTeamActivityForFallback(4184, now - 15 * 60 * 1000)
	assert.ok(requested.includes(1) && requested.includes(3) && requested.includes(7),
		`expected a union of recent windows, got ${requested.join(",")}`)
	assert.ok(!requested.includes(2), "n_past_days=2 is known empty and must not be requested")
	assert.strictEqual(items.length, 1, "the same own returned by several windows must be deduplicated")
	assert.strictEqual(items[0].user_id, 376729)
	assert.strictEqual(items[0].name, "Facts")
	assert.ok(items[0]._activityTs > 0, "expected _activityTs to be computed")

	requested = []
	await api.getRecentTeamActivityForFallback(4184, now - 15 * 60 * 1000, { minPastDays: 7 })
	assert.ok(requested.includes(7), `explicit minPastDays must be requested, got ${requested.join(",")}`)

	requested = []
	await api.getRecentTeamActivityForFallback(4184, now - (30 * 86400000) + 3600000)
	assert.ok(requested.includes(30), `wide windows keep their own day count, got ${requested.join(",")}`)

	// Regression: an empty bucket must not hide an own returned by a neighbouring window.
	requested = []
	api.getTeamActivity = async (teamId, { nPastDays } = {}) => {
		requested.push(nPastDays)
		return nPastDays === 3 ? [] : [own()]
	}
	const merged = await api.getRecentTeamActivityForFallback(4184, now - 24 * 60 * 60 * 1000)
	assert.strictEqual(merged.length, 1)

	// Window failures must not mask a successful window.
	requested = []
	api.getTeamActivity = async (teamId, { nPastDays } = {}) => {
		requested.push(nPastDays)
		if (nPastDays === 3) {
			const error = new Error("HTTP 429 for team/activity")
			error.status = 429
			throw error
		}
		return [own()]
	}
	const partial = await api.getRecentTeamActivityForFallback(4184, now - 24 * 60 * 60 * 1000)
	assert.strictEqual(partial.length, 1)

	console.log("team-activity-past-days.test.js: ok")
}

run().catch(error => {
	console.error(error)
	process.exit(1)
})

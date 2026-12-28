"use strict"

const assert = require("assert")
const {
	HtbApiConnector,
	mergeActivityEntry,
	teamActivityItemToMemberEntry,
	activityEntryExists,
} = require("../modules/htb-api.js")

function runHydrate() {
	const member = { id: 42, name: "Seimu", activity: [] }
	const entry = teamActivityItemToMemberEntry({
		object_type: "machine",
		name: "Cap",
		type: "user",
		date: "2026-06-17T10:00:00.000000Z",
		first_blood: true,
		id: 9,
	})

	assert.ok(entry)
	assert.strictEqual(entry.object_type, "machine")
	assert.strictEqual(entry.type, "user")
	assert.strictEqual(entry.first_blood, true)

	assert.ok(mergeActivityEntry(member, entry))
	assert.strictEqual(member.activity.length, 1)
	assert.ok(activityEntryExists(member, entry))
	assert.ok(!mergeActivityEntry(member, entry))

	const rootEntry = teamActivityItemToMemberEntry({
		object_type: "machine",
		name: "Cap",
		type: "root",
		date: "2026-06-18T10:00:00.000000Z",
		id: 9,
	})
	assert.ok(mergeActivityEntry(member, rootEntry))
	assert.strictEqual(member.activity.length, 2)
}

async function runTargetActivity() {
	const target = { id: 624, name: "Sightless", type: "machine", points: 30, avatar: "/img/sightless.png" }
	const raw = {
		created_at: "2026-12-27T12:18:06.000Z",
		date: "December 27th, 2026 12:18 pm",
		date_diff: "1 day ago",
		user_id: 376729,
		user_name: "psyray",
		user_avatar: null,
		type: "root",
		blood_type: null,
	}

	// machine/activity items have no object_type/name; target supplies them.
	const entry = teamActivityItemToMemberEntry(raw, target)
	assert.ok(entry)
	assert.strictEqual(entry.object_type, "machine")
	assert.strictEqual(entry.name, "Sightless")
	assert.strictEqual(entry.type, "root")
	assert.strictEqual(entry.id, 624)
	assert.strictEqual(entry.date, raw.created_at)
	assert.strictEqual(entry.points, 30)

	// challenge/activity items use type "blood" for a first blood; the cached entry
	// must use type "challenge" like team/activity entries.
	const challengeTarget = { id: 1975, name: "Brood Parasite", type: "challenge", points: 40 }
	const challengeEntry = teamActivityItemToMemberEntry({
		created_at: "2026-12-18T19:09:27.000Z",
		date: "December 18th, 2026 7:09 pm",
		date_diff: "1 week ago",
		user_id: 480556,
		type: "blood",
	}, challengeTarget)
	assert.ok(challengeEntry)
	assert.strictEqual(challengeEntry.object_type, "challenge")
	assert.strictEqual(challengeEntry.type, "challenge")
	assert.strictEqual(challengeEntry.first_blood, true)
	assert.strictEqual(challengeEntry.name, "Brood Parasite")
	assert.strictEqual(challengeEntry.id, 1975)

	// Must deduplicate against a cached team/activity entry for the same machine own.
	const member = { id: 376729, name: "psyray", activity: [] }
	const teamEntry = teamActivityItemToMemberEntry({
		object_type: "machine",
		name: "Sightless",
		type: "root",
		date: "2026-12-27T12:18:06.000000Z",
		id: 624,
	})
	assert.ok(mergeActivityEntry(member, teamEntry))
	assert.ok(!mergeActivityEntry(member, entry))

	// getTargetActivityForTeam must resolve raw machine/activity items via the target.
	const api = new HtbApiConnector()
	api.getMachineActivity = async () => [raw, { ...raw, user_id: 999 }]
	const mapped = await api.getTargetActivityForTeam(target, [376729])
	assert.strictEqual(mapped.length, 1)
	assert.strictEqual(mapped[0].uid, 376729)
	assert.strictEqual(mapped[0].entry.name, "Sightless")
	assert.strictEqual(mapped[0].entry.type, "root")
	assert.strictEqual(mapped[0].entry.object_type, "machine")

	// challenge/activity path too.
	const apiChallenge = new HtbApiConnector()
	apiChallenge.getChallengeActivity = async () => [{
		created_at: "2026-12-18T19:09:27.000Z",
		date: "December 18th, 2026 7:09 pm",
		date_diff: "1 week ago",
		user_id: 480556,
		type: "blood",
	}]
	const mappedChallenge = await apiChallenge.getTargetActivityForTeam(challengeTarget, [480556])
	assert.strictEqual(mappedChallenge.length, 1)
	assert.strictEqual(mappedChallenge[0].entry.object_type, "challenge")
	assert.strictEqual(mappedChallenge[0].entry.type, "challenge")
	assert.strictEqual(mappedChallenge[0].entry.name, "Brood Parasite")
}

async function run() {
	runHydrate()
	await runTargetActivity()
	console.log("member-activity-hydrate.test.js: ok")
}

run().catch(error => {
	console.error(error)
	process.exit(1)
})

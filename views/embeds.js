/** @module HtbEmbeds */

const { Format: F } = require("../helpers/format.js")
const { MessageEmbed, MessageAttachment: Attachment } = require("discord.js")
const { SevenDatastore } = require("../models/SevenDatastore.js")
const { Helpers: H } = require("../helpers/helpers.js")
const {	checkSelfName } = require("../helpers/nlp.js")
const TD = require("turndown")
const td = new TD()
const sharp = require("sharp")
const request = require("superagent")

const DFLT = null

class HtbEmbeds {
	/**
	 * 
	 * @param {SevenDatastore} sevenDatastore 
	 */
	constructor(sevenDatastore, emojiFactory) {
		this.ds = sevenDatastore
		this.E = emojiFactory
	}
	get MEMBER_INFO_BASE() { return new MessageEmbed().setColor(F.COL.HTB_GREEN) }
	get MEMBER_RANK_BASE() { return new MessageEmbed().setColor(F.COL.NUGGET_YELLOW) }
	get TEAM_INFO_BASE() { return new MessageEmbed().setColor(F.COL.VIVID_PURPLE) }
	get TARGET_INFO_BASE() { return new MessageEmbed().setColor(F.COL.AQUAMARINE) }
	get ERROR_BASE() { return new MessageEmbed().setColor(F.COL.MALWARE_RED) }
	get CHART_BASE() { return new MessageEmbed().setColor(F.COL.AZURE) }
	get PUSHER_BASE() { return new MessageEmbed().setColor(F.COL.AQUAMARINE) }

	get MACHINE_TEMPLATE() {
		return {
			id: DFLT,
			os: DFLT,
			name: DFLT,
			avatar: DFLT,
			maker1: DFLT,
			maker2: DFLT,
			teamSolves: DFLT,
			userBlood: DFLT,
			rootBlood: DFLT,
			IP: DFLT,
			difficulty: DFLT,
			points: DFLT,
			status: DFLT,
			releaseDate: DFLT,
			rating: DFLT,
			age: DFLT,
			tags: DFLT
		}
	}

	get ENTITY_UNFOUND() {
		return this.ERROR_BASE.setTitle(`${H.any("Couldn't find anything.","Nothing here!","Can't find that.", "Uh oh, unsafe access of null index.", "Whoops, wrong address.", "404 NOT FOUND", "418 I'm a teapot")}  ${H.any("👀", "💩", "🤷‍♀️", "🤦‍♂️", "😿", "💣")}`)
			.setDescription(`Maybe I haven't ${H.any("parsed it yet",
				"gotten that one yet",
				"updated recently enough to catch it",
				"read the news recently")}${H.any("?", ".")}${(H.maybe(0.2) ? " " + H.any("🌧", "☔", "🎉", "🤔") : "")}`)
	}

	/* INFOBOXES */

	async infoFor(type, identifier, isId = false, discordMessage = null, target=null) {
		console.info(`Sending target info message for ${target?target.type:type} '${target?target.name:identifier}'...`)
		if (identifier == "i" && !(H.sAcc(target,"type"))) {
			return this.ENTITY_UNFOUND.setTitle("Hmm...").setDescription(`**I only know you on Discord${discordMessage ? `, ${discordMessage.author.username}`: ""}.**\nPlease indicate your username on Hack The Box (I won't make assumptions even if it's the same) -- like "seven i am [username] on hackthebox". I'll link things up properly then. 👋`)
		}
		target = (target && target.type ? target : this.ds.resolveEnt(identifier, type, isId, discordMessage, false))
		if ((!target || !target.type) && identifier && this.ds.ensureCachedTarget) {
			const normalizeType = (value) => (value === "starting_point" ? "machine" : value)
			const typesToTry = type
				? [normalizeType(type)]
				: ["machine", "challenge", "fortress", "endgame", "prolab"]
			for (const tryType of typesToTry) {
				const ensured = await this.ds.ensureCachedTarget(tryType, identifier, { trigger: "infoFor" })
				if (ensured) {
					target = ensured
					break
				}
			}
		}
		if (!target || !target.type) target = { type: null }
		if (target.country_name) { // A living, breathing human being
			target.type = "member"
		}
		// console.log(target)
		var embed = this.TARGET_INFO_BASE
		switch (target.type) {
		case "machine": {
			/** MACHINE EMBED CONSTRUCTOR **/
			var { id, os, name, ip = "10.10.10.[?]", avatar, maker, maker2, userBlood, rootBlood,
				difficultyText: difficulty, points = 0, retired, retiredate, release, stars=false, user_owns_count: users,
				root_owns_count: roots, submission = false, status = "", tester} = target
			difficulty = difficulty || target.difficulty
			embed.attachFiles(new Attachment(`./static/img/${F.osNameToIconFile(os)}`, "os.png"))
				.setAuthor(name, "attachment://os.png", F.machineProfileUrl(target))
				.setDescription(
					(os == "Other" ? "A kind of weird" : `${F.aOrAn(os)} ${os}`) + ` box${(submission ? " submission " : "")}${maker || maker2 ? ` by **${F.memberToMdLink(maker,true,this.ds.tryDiscordifyUid(maker.id))}` +
						`${(maker2 ? "** & **" + F.memberToMdLink(maker2) : "")}**` : ""}.` +
						`\nIP Address: **[${ip || "Unknown"}](http://${ip || "0"}/)**`)
				.setThumbnail(F.avatar2Url(avatar))
				.addField("`  " + `${F.difficultySymbol(difficulty)} ${F.STL(difficulty + " [+" + points + "pt]", "bs")}` + "  `",
					"```diff\n" +
						`${(retired ? "-  " : "   ") + "Status   :"} ${(retired ? "🧟 Retired" : (H.isPastDate(release) ? "👾 Active" : (submission ? `🆕 ${F.STL(status,"bs")}` : "🔥 𝗨𝗡𝗥𝗘𝗟𝗘𝗔𝗦𝗘𝗗")))}\n`
						+ `+  Rating   : ${(stars != false ? F.ratingString(stars) : "Unrated")}\n`
						+ (tester ? `-  Tester   : ${(tester.name? F.STL(tester.name,"bs") : "None assigned")}\n` : "")
						+ (roots + users > 0 ? "+  Owns     : " : "")
						+ (users ? "💻 " + users : "") + (users && roots ? " " : "")
						+ (roots ? "👩‍💻 " + roots : "") + (roots + users > 0 ? "\n" : "")
						+ (!submission ? (roots + users > 0 ? "-  Bloods   : " : `-  Bloods   : ${F.STL("None taken!\n", "bs")}`) : "")
						+ (userBlood ? "🔹 " + userBlood.user.name : (roots && users == 0 ? "(No [U] blood!)" : "")) + (userBlood ? " " : "")
						+ (rootBlood ? "🔸 " + rootBlood.user.name : (users && roots == 0 ? "(No [R] blood!)" : "")) + (!submission ? (roots + users > 0 ? "\n" : ""):"")
						+ `+  ${(H.isPastDate(release) ? "Released" : "Release ")} : ${(submission ? "Unannounced" : `${H.isOldDate(release) ? new Date(release).getUTCFullYear() + " (" : ""}${F.fuzzyAge(new Date(release))}${H.isOldDate(release)?")":""}`)}\n`
						+ (retired ? `-  Retired  : ${F.timeSince(new Date(retiredate))}\n` : "")
						+ "```",
					false)
				.setFooter(`ℹ️  Machines last updated ${F.timeSince(this.ds.LAST_UPDATE)}`)
			if ("tags" in target) {
				// console.info(this.ds.MISC.MACHINE_TAGS, target.tags)
				var tagDict = {}
				target.tags.map(tag => {
					// console.info(tag)
					const category = Object.values(this.ds.MISC.MACHINE_TAGS).find(e => e.id == tag.tag_category_id)
					// console.info(category)
					const subtype = (category ? category.tags.find(e => e.id == tag.id) || null : null)
					if (subtype && category) {
						if (!Array.isArray(tagDict[category.name])) {
							tagDict[category.name] = []
						}
						tagDict[category.name].push([subtype.name])
					}
				})
				// console.log(tagDict)
				Object.keys(tagDict).forEach(key => embed.addField(key, F.STL(tagDict[key].join("\n"), "spoiler_mono"), true))
			}
			break
		}
		case "sp_machine": {
			/** STARTING POINT MACHINE EMBED CONSTRUCTOR **/
			var { id, tier, os, name, avatar, difficultyText: difficulty} = target
			difficulty = difficulty || target.difficulty
			embed.attachFiles(new Attachment(`./static/img/${F.osNameToIconFile(os)}`, "os.png"))
				.setAuthor(name, "attachment://os.png", F.machineProfileUrl(target))
				.setThumbnail(F.avatar2Url(avatar))
				.setDescription(`A **Tier ${tier.id - 1}** ${os} **[Starting Point](https://app.hackthebox.com/starting-point)** box with \`${target.tasks?.length}\` tasks.`)
				.addField("Difficulty","` " + `${F.difficultySymbol(difficulty)} ${F.STL(difficulty, "bs")}` +" `")
			break
		}
		case "member": {
			/** TEAM MEMBER EMBED CONSTRUCTOR **/
			const { id, name, rank, rank_text, points, ranking, rank_id, next_rank, respects, team, avatar, country_code: nat, country_name,
				endgames, fortresses, prolabs, user_owns: users, system_owns: roots, challenge_owns, current_rank_progress: rankProgress,
				user_bloods, system_bloods, challenge_bloods, description, university_name: uni, website, github, linkedin, twitter } = target

			const challs = H.sAcc(challenge_owns, "solved", null) || 0
			const hasOwns = (roots + users + challs > 0)
			const hasBloods = (user_bloods || 0) + (system_bloods || 0) + (challenge_bloods || 0) > 0
			const hasRespect = Boolean(respects)

			embed.setAuthor(this.ds.tryDiscordifyUid(id, target.self) || target.name + "  " + F.rankSymbol(rank),
				(team ? F.avatar2Url(team.avatar) : ""),
				F.memberProfileUrl(target))
				.setDescription(F.getFlag(nat) + "⠀**[" + (rank_text || rank) + ".]"
						+ `(${F.memberProfileUrl(target)}`
						+ ")**" + (team ? ` ${(process.env.HTB_UNIVERSITY_ID ? "Member" : F.toTitleCase(target.role || "member"))} of the **[${team.name}](${F.teamProfileUrlFromId(team.id)} 'View on HTB')** team.\n` : "\n")
						+ (rank_id < 7 && H.maybe(0.1) ? `(${name} often dreams about achieving the rank of ${next_rank}, but so far the goal has proved elusive.)` : "")
						+ (description ? `\`\`\`fix\n${F.safe(description.trim().slice(0, 200))}\n\`\`\`` : "")
						+ (uni ? (!process.env.HTB_UNIVERSITY_ID ? "Student at " : F.toTitleCase(target.role) + " for ") + "**" + F.safe(uni) + "**.\n" : ""))
				.setThumbnail(F.avatar2Url(avatar))
				.addField("`  " + `( 🌍 ${F.STL(ranking ? F.nth(ranking) : "Unranked", "bs")}${team && team.id == this.ds.TEAM_STATS.id ? ` | 👥 ${F.STL(F.nth(this.ds.getMemberTeamRankById(id)), "bs")}`:""} ) 🍕 [+${F.STL(points.toString(), "bs")}]`
						+ "  `",
				"```diff\n"
						+ (hasRespect ? `  Locale   : ${F.STL(country_name,"bs")}\n` : "")
						+ (hasRespect ? `+ Respect  : ${F.numS(respects)}\n` : "")
						+ (hasOwns ? `× Owns     : ${this.ownString(users, roots, challs)}` : "")
						+ (hasBloods ? `- Bloods   : ${this.bloodString(user_bloods, system_bloods, challenge_bloods)}` : "")
						+ (rank_id < 7 ? `+ NextRank : ${F.STL(next_rank,"bs")}\n`
						+ (rankProgress > 0 ? `         ⤷ : ${F.progressBar(rankProgress, 8, true)}\n`:"") : "")
						+ "```",
				false)
				.setFooter(`ℹ️  Members last updated ${F.timeSince(this.ds.LAST_UPDATE)}`)
			const checkProgress = (progressArray) => Array.isArray(progressArray) && progressArray.length
				? progressArray.map(e => e.completion_percentage).reduce((prev, next) => prev + next)
				: 0
			if (this.socialString(github, linkedin, twitter, website)) {
				embed.addField("Social", this.socialString(github, linkedin, twitter, website), false)
			}
			if (checkProgress(endgames)) {
				embed.addField("Endgame", "```md\n"
						+ endgames.map(e => ` [${F.STL(e.name, "s")}]( ${F.progressBar(e.completion_percentage, 8, false)} ) ${e.completion_percentage}%`).join("\n") + "\n```",
				false)
			}
			if (checkProgress(fortresses)) {
				embed.addField("Fortress", "```fix\n"
						+ fortresses.map(e => ` ${F.STL(e.name, "bs")} - ${F.progressBar(e.completion_percentage)}`).join("\n") + "\n```",
				false)
			}
			if (checkProgress(prolabs)) {
				embed.addField("Pro Lab", "```md\n"
						+ prolabs.map((e, idx) => `${(idx % 2 == 1 ? "#" : "-")} ${F.STL(e.name, "s")} - ${F.progressBar(e.completion_percentage)}`).join("\n") + "\n```",
				false)
			}
			break
		}
		case null: {
			embed = this.ENTITY_UNFOUND.setDescription(identifier ? `Sorry, I couldn't find ${type ? `any ${type}` : "anything"} by the identifier '${identifier}'. 🤔` : "Sorry, I couldn't parse any identifier (target / username) from your message.")
		} break
		case "challenge": {
			/** CHALLENGE EMBED CONSTRUCTOR **/
			const { id, name, description, retired, difficulty, avg_difficulty, points, difficulty_chart, solves,
				likes, dislikes, release_date: release, category_name: cat, first_blood_user: fbu, first_blood_user_id: fbi,
				first_blood_time: fbt, creator_id: cid, creator_name: cname, creator_avatar: cimage } = target
			embed.attachFiles(new Attachment(`./static/img/${F.challengeCategoryNameToIconFile(cat)}`, "os.png"))
				.setAuthor(name, "attachment://os.png", F.challengeProfileUrl(target))
				.setDescription(
					`${F.aOrAn(cat)} ${cat} challenge by **${F.memberToMdLink({id:cid,name:cname},true,this.ds.tryDiscordifyUid(cid))}**.` +
						`\n> ${description}`)
				.setThumbnail(F.avatar2Url(cimage))
				.addField("`  " + `${F.difficultySymbol(difficulty)} ${F.STL(difficulty + " [+" + points + "pt]", "bs")}` + "  `",
					"```diff\n" +
						`${(retired ? "- " : "  ") + "Status   :"} ${(retired ? "🧟 Retired" : (H.isPastDate(release) ? "👾 Active" : "🔥 𝗨𝗡𝗥𝗘𝗟𝗘𝗔𝗦𝗘𝗗"))}\n`
						+ `+ Rating   : ${F.ratingString(5 * (likes / (likes + dislikes)))}\n`
						+ (difficulty ? `+ Level    : ${F.STL(difficulty,"bs")} (${avg_difficulty} / 100)\n` : "")
						+ (solves ? `+ Solves   : ${F.STL(solves,"bs")} [G]\n` : "")
						+ (fbu ? "- Blood    : " : `-  Blood    : ${F.STL("None taken!", "bs")}`)
						+ `${(fbu ? "🩸 " + fbu : "")} (${fbt})` + "\n"
						+ `+ ${(H.isPastDate(release) ? "Released" : "Release ")} : ${`${H.isOldDate(release) ? new Date(release).getUTCFullYear() + " (" : ""}${F.fuzzyAge(new Date(release))}${H.isOldDate(release)?")":""}`}\n`
						+ (retired ? "- Retired  : True" : "")
						+ "```",
					false)
				.setFooter(`ℹ️  Challenges last updated ${F.timeSince(this.ds.LAST_UPDATE)}`)
			break
		}
		case "fortress": {
			console.log(target)
			const { id, name, image, cover_image_url, number_of_flags,
				user_availability, ip, company, reset_votes, description,
				has_completion_message, completion_message, progress_percent,
				players_completed, points, flags, type} = target
			
			embed.attachFiles(new Attachment(F.getIcon(type), `${type}.png`))
				.setAuthor(`${name} ${F.special2Proper(type)}`, `attachment://${type}.png`, company.url)
				.setThumbnail(company.image)
				.setImage(cover_image_url)
				.setDescription(`${F.aOrAn(type)} ${F.special2Proper(type)} by ${(company? F.mdLink(company.name, F.profileUrl(target)) : false)}.` +
				(description? `\n> ${description.split("\n").join("\n> ")}` + `\nIP Address: **[${ip || "Unknown"}](http://${ip || "0"}/)**`: ""))
				
			if (flags && Object.keys(flags).length) {
				embed.addField(`${(flags.length != 1? "Flags": "Flag")}`, `\`\`\`js\n${flags.map(e => `${e.id.toString().padStart(2,"0")} ${F.STL(e.title,"m")}`).join("\n")}\`\`\``)
			}
			break
		}
		case "endgame": {
			console.log(target)
			let { id, name, avatar_url, cover_image_url,
				retired, vip, creators, endgame_machines_count, flags,
				endgame_flags_count, user_availability,
				is_new, points, players_completed, endgame_reset_votes,
				most_recent_reset, entry_points, video_url,
				description, completion_icon, completion_text, type} = target
			description = description.replace(`<h4>${name}</h4>`, "").trim()
			description = td.turndown(description)
			
			embed.attachFiles(new Attachment(F.getIcon(type), `${type}.png`))
				.setAuthor(`${name} ${F.special2Proper(type)}`, `attachment://${type}.png`, F.profileUrl(target))
				.setThumbnail(avatar_url)
				.setImage(cover_image_url)
				.setDescription(`${F.aOrAn(type)} ${F.special2Proper(type)} by **${F.memberToMdLink(creators[0],true,this.ds.tryDiscordifyUid(creators[0].id))}` +
				`${(creators.length > 1 ? "** & **" + F.memberToMdLink(creators[1]) : "")}**.` +
				(description? `\n> ${description.split("\n").join("\n> ")}` : ""))
			
			if (entry_points && entry_points.length) {
				embed.addField(`${(entry_points.length != 1? "Entry Points": "Entry Point")}`, `${entry_points.map(ep=>`**[\`${ep}\`](http://${ep}/)**`).join("\n")}`)
			}
				
			if (flags && Object.keys(flags).length) {
				embed.addField(`${(flags.length != 1? "Flags": "Flag")}`, `\`\`\`js\n${flags.map(e => `${e.id.toString().padStart(2,"0")} ${F.STL(e.title,"m")}`).join("\n")}\`\`\``)
			}
			break
		}
		case "prolab": {
			let { name, flags,
				entry_points, description, type } = target
			const creators = target.lab_masters?.length
				? target.lab_masters
				: (target.lab_master ? [target.lab_master] : [])
			if (description) {
				description = description.replace(`<h4>${name}</h4>`, "").trim()
				description = td.turndown(description)
				description = F.convertProLabDescription(description)
			}
			var prolab_avatar = null
			try {
				const agent = request.agent()
				let SVG = await agent.get(`https://app.hackthebox.com/images/icons/ic-prolabs/ic-${name.toLowerCase()}-overview.svg`)
				prolab_avatar = await sharp(SVG.body).resize(280, 128,{fit:"contain", background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer()
			} catch (error) {
				console.error(error)
			}
			const masterThumb = creators[0]?.avatar_thumb || target.avatar_48_url || target.avatar_url
			embed.attachFiles(new Attachment(F.getIcon(type), `${type}.png`))
				.attachFiles(new Attachment(prolab_avatar || F.getIcon(type), `${name}.png`))
				.setAuthor(`${F.special2Proper(type)}: ${name}`, `attachment://${type}.png`, F.profileUrl(target))
			if (masterThumb) embed.setThumbnail(F.avatar2Url(masterThumb))
			embed.setImage(`attachment://${name}.png`)
				.setFooter("🠔 The same logo, but smaller!",`attachment://${name}.png`)
			const creatorLine = creators.length
				? ` by **${F.memberToMdLink(creators[0], true, this.ds.tryDiscordifyUid(creators[0].id))}` +
					`${(creators.length > 1 ? "** & **" + F.memberToMdLink(creators[1]) : "")}**`
				: ""
			embed.setDescription(`${F.aOrAn(type)} ${F.special2Proper(type)}${creatorLine}.` +
				(description ? `\n${description}` : ""))
			
			if (entry_points && entry_points.length) {
				embed.addField(`${(entry_points.length != 1? "Entry Points": "Entry Point")}`, `${entry_points.map(ep=>`**[\`${ep}\`](http://${ep}/)**`).join("\n")}`)
			}
				
			if (flags && Object.keys(flags).length) {
				embed.addField(`${(flags.length != 1? "Flags": "Flag")}`, `\`\`\`js\n${flags.map(e => `${e.id.toString().padStart(2,"0")} ${F.STL(e.title,"m")}`).join("\n")}\`\`\``)
			}
			break
		}
		case "flag": {
			const { idx, name, parent, type} = target
			embed.attachFiles(new Attachment(F.getIcon(parent.type), `${type}.png`))
				.setAuthor(`Flag from the ${parent.name} ${F.special2Proper(parent.type)}`, `attachment://${type}.png`, F.profileUrl(target.parent))
				.setTitle(`"${name}"`)
				.setDescription(`The ${F.nth(idx)} flag from the ${F.targetLink(parent)} ${F.special2Proper(parent.type)} by ${(parent.company? F.mdLink(parent.company, F.profileUrl(target.parent)) : false) || F.andifyList(parent.makers.map(m => F.mdLink(m.username,F.memberProfileUrl({id:m.id}))))}.`)
		} break
		
		default: 
			embed.setDescription(`No pretty embed available for this thing (\`${target.type}\` ${target.name? ` '${target.name}'` : ""}). Bummer!`)
		}
		// console.info(embed)
		return embed
	}

	teamInfo() {

		var TEAM_EMBED = this.TEAM_INFO_BASE

		if (!this.ds.TEAM_STATS?.type) {
			return TEAM_EMBED
				.setTitle("Team data unavailable")
				.setDescription("HTB team data is not loaded yet. Try `seven force update` or wait for the next scheduled sync.")
		}

		/** TEAM SUMMARY EMBED CONSTRUCTOR **/
		if (this.ds.TEAM_STATS.type == "team") {
			const { id: tid, twitter,facebook,discord, motto, description, name:tname, country_code:cc, country_name:cn, rank, points, respects, captain, user_owns, system_owns, first_bloods, avatar_url: tavatar} = this.ds.TEAM_STATS
			var leaderList = this.ds.getMdLinksForUids(this.ds.getTopMembers(15), false, "points")
			var founder = this.ds.getMemberById(captain?.id) || captain
			if (!founder?.name) {
				return TEAM_EMBED
					.setTitle("Team data incomplete")
					.setDescription("Team profile is loaded but member details are missing. Run `seven force update` to refresh team data.")
			}
			TEAM_EMBED
				.setAuthor(`Group by ${founder.name}`, F.avatar2Url(founder.avatar || founder.avatar_thumb), F.memberProfileUrl(founder))
				.setTitle(`${F.getFlag(cc)}  ${tname}`)
				.setThumbnail(tavatar)
				.setDescription(`Team from ${F.STL(cn,"bs")}.\n\`\`\`fix\n${motto}\n\`\`\`` + (respects ? `\n⭐ The members of ${tname} have earned the ${H.any("deepest","profoundest","fullest","heartiest","most hearty of","dedicated", "sincere")} respect of ${F.STL(respects,"bs")} HTB users for their ${H.any("baudy","insane","ridiculously clever", "unbelievably dextrous", "haphazard string of", "mind-blowing")} accomplishments.`: ""))
			if (this.teamSocialString(twitter,facebook,discord)) {
				TEAM_EMBED.addField("Social", this.teamSocialString(twitter,facebook,discord), false)
			}
			TEAM_EMBED.addField("Ranking","Global: **[#" + rank + "](http://0)**", true)
				.addField("Points","**[" + points + "](http://0)**", true)
				.addField("0wnage",`Roots:** [${system_owns}](http://0)\n**Users:** [${user_owns}](http://0)**`, true)
				.setImage(F.noncifyUrl(`https://hackthebox.com/badge/team/image/${tid}`))
				.setFooter("ℹ️  Team info last updated " + F.timeSince(this.ds.LAST_UPDATE))
			var sections = H.chunk(leaderList.slice(0, 15), 5)
			sections.forEach((e, i) => {
				TEAM_EMBED.addField((i == 0 ? "MVP List" : 	`${i+1}/${sections.length}` ),`**${e.join("**\n**")}**`, true)
			})
		} else if (this.ds.TEAM_STATS.type == "university") {
			const { name:uni_name, url, country:cc, rank, points, respects, captain, user_owns, root_owns, challenge_owns, fortress, endgame, user_bloods, root_bloods, challenge_bloods, avatar_url: avatar} = this.ds.TEAM_STATS
			var uniLeaderList = this.ds.getMdLinksForUids(this.ds.getTopMembers(15), false, "points")
			var uniAdmin = this.ds.getMemberById(captain?.id) || captain
			if (!uniAdmin?.name) {
				return TEAM_EMBED
					.setTitle("University data incomplete")
					.setDescription("University profile is loaded but member details are missing. Run `seven force update` to refresh team data.")
			}
			TEAM_EMBED
				.setAuthor(`University Profile monitored by ${uniAdmin.name}`, F.avatar2Url(uniAdmin.avatar || uniAdmin.avatar_thumb), F.memberProfileUrl(uniAdmin))
				.setTitle(`${F.getFlag(cc)}  ${uni_name}`)
				.setThumbnail(avatar)
				.setDescription((url ? F.mdLink("University Site", url, true, "Visit this university's homepage.") : "") + (respects ? `\n⭐ The members of ${uni_name} have earned the ${H.any("deepest","profoundest","fullest","heartiest","most hearty of","dedicated", "sincere")} respect of ${F.STL(respects,"bs")} HTB users for their ${H.any("baudy","insane","ridiculously clever", "unbelievably dextrous", "haphazard string of", "mind-blowing")} accomplishments.`: ""))
			TEAM_EMBED.addField("0wnage",`Roots:** [${root_owns}](http://0)\n**Users:** [${user_owns}](http://0)**\nChallenge:** [${challenge_owns}](http://0)**\nEndgame:** [${endgame}](http://0)**\nFortress:** [${fortress}](http://0)**`, true)
				.addField("Ranking","Global: **[#" + rank + "](http://0)**", true)
				.addField("Points","**[" + points + "](http://0)**", true)
				
				.setFooter("ℹ️  University info last updated " + F.timeSince(this.ds.LAST_UPDATE))
			var sections = H.chunk(uniLeaderList.slice(0, 15), 5)
			sections.forEach((e, i) => {
				TEAM_EMBED.addField((i == 0 ? "MVP List" : 	`${i+1}/${sections.length}` ),`**${e.join("**\n**")}**`, true)
			})

		}
		
		return TEAM_EMBED
	}

	teamRank() {
		if (!this.ds.TEAM_STATS?.name) {
			return this.TEAM_INFO_BASE
				.setTitle("Team rank unavailable")
				.setDescription("HTB team data is not loaded yet. Try `seven force update` or wait for the next scheduled sync.")
		}
		return this.TEAM_INFO_BASE
			.attachFiles(new Attachment("./static/img/ui/rank.png", "rank.png"))
			.setAuthor(this.ds.TEAM_STATS.name, "attachment://rank.png", F.teamProfileUrl(this.ds.TEAM_STATS))
			.setThumbnail(this.ds.TEAM_STATS.avatar_url)
			.setDescription(`Global Rank: ${F.mdLink(this.ds.TEAM_STATS.rank, F.teamProfileUrl(this.ds.TEAM_STATS))}`)
			.setFooter(`ℹ️  Rank data last updated ${F.timeSince(this.ds.LAST_UPDATE)}`)
	}

	teamLeaderboard() {
		if (!this.ds.TEAM_STATS?.name || !Object.keys(this.ds.TEAM_MEMBERS).length) {
			return this.TEAM_INFO_BASE
				.setTitle("Leaderboard unavailable")
				.setDescription("No team member data is loaded yet. Try `seven force update` or wait for the next scheduled sync.")
		}
		var leaderLinkArray = F.mdItemizeList((this.ds.getMdLinksForUids(this.ds.getTopMembers(60), false, "points")))
		var embed = this.TEAM_INFO_BASE
			.attachFiles(new Attachment("./static/img/ui/rank.png", "rank.png"))
			.setAuthor(this.ds.TEAM_STATS.name, "attachment://rank.png", F.teamProfileUrl(this.ds.TEAM_STATS))
			.setTitle("Leaderboard")
			.setDescription("Top team members by points.")
		const topMemberThumb = F.avatarFullUrl(this.ds.getMemberById(this.ds.getTopMembers(1)))
		if (topMemberThumb) embed.setThumbnail(topMemberThumb)
		embed.setFooter("ℹ️  Hover over a name to see individual points [Desktop]")
		var chunkedFields = H.chunk(leaderLinkArray, 10)
		// console.log(chunkedFields)
		chunkedFields.forEach(field => embed.addField("…", field, true))
		return embed
	}

	teamLeader(member) {
		
		if (member) {
			const embed = this.MEMBER_RANK_BASE.setTitle(this.ds.tryDiscordifyUid(member.id))
			const authorIcon = F.memberTeamAvatarUrl(member)
			if (authorIcon) {
				embed.setAuthor(H.any("💯", "🏆", "🎖️", "🔮", "💠", "💎", "👑") + " Team Leader", authorIcon, "")
			} else {
				embed.setAuthor(H.any("💯", "🏆", "🎖️", "🔮", "💠", "💎", "👑") + " Team Leader")
			}
			const thumb = F.avatarFullUrl(member)
			if (thumb) embed.setThumbnail(thumb)
			return embed
				.setDescription(`Global Rank: ${F.memberToMdLink(member, true, member.ranking)}\nTeam Rank:  ${F.memberToMdLink(member, true, "1")}`)
				.setFooter(`ℹ️  Rank data last updated ${F.timeSince(this.ds.LAST_UPDATE)}`)
		} else {
			return this.ENTITY_UNFOUND
		}
	}

	teamFlagboard(){
		// var flags = []
		var flags = this.ds.vTM.map(member => F.getFlag(member.country_code))
		
		var flagsSorted = flags.slice().sort()

		var flagString = ""
		var sortedFlagString = ""
		const percentages = (xs) =>	xs.reduce((pcts, x) => ({...pcts, [x]: (pcts [x] || 0) + 100 / (xs .length)}), {})
		var flagPercentages = Object.entries(percentages(flags))
		var flagStatString = flagPercentages.sort((a, b) => (a[1] < b[1]) ? 1 : -1).map(pair => `${pair[0]}: ${pair[1].toFixed(1)}%`).join("\n")

		var spliced = H.split(9, flags)
		spliced.forEach(flagRow => {
			flagString += "\n" + flagRow.join(" ")
		})
		
		var sortSpliced = H.split(9, flagsSorted)
		sortSpliced.forEach(flagRow => {
			sortedFlagString += "\n" + flagRow.join(" ")
		})

		return this.TEAM_INFO_BASE.attachFiles(new Attachment("./static/img/ui/rank.png", "rank.png"))
			.setAuthor(H.any("🗺️", "🌎", "🌏", "🌍", "🌐", "🚩", "⛳", "🛂", "🛫", "✈️", "🛩️") + " Team Locales", "attachment://rank.png", F.teamProfileUrl(this.ds.TEAM_STATS))
			.setThumbnail(this.ds.TEAM_STATS.avatar_url)
			.setColor(F.COL.VIVID_PURPLE)
			.setFooter("ℹ️  How cool is this feature?!")
			.setDescription(H.any(flagString, sortedFlagString, flagStatString))
		
	}

	achievementInfo(member, limit = 5) {
		if (!member?.activity?.length) {
			return this.MEMBER_INFO_BASE
				.setAuthor("Recent activity", F.avatar2Url(member.avatar), F.memberProfileUrl(member))
				.setDescription("No recent activity recorded in cache yet.")
		}
		const recent = [...member.activity]
			.sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
			.slice(0, limit)
		const lines = recent.map(entry => {
			const label = entry.flag_title ? `\`${entry.flag_title}\` on ` : ""
			return `• ${label}${F.mdLink(entry.name, F.profileUrl({ id: entry.id, type: entry.object_type, name: entry.name }), true, F.timeSince(new Date(entry.date)))}`
		})
		return this.MEMBER_INFO_BASE
			.setAuthor("Recent activity", F.avatar2Url(member.avatar), F.memberProfileUrl(member))
			.setDescription(lines.join("\n"))
	}

	/* OWNAGE CHECKS */

	teamOwnsForTarget(target=null, limit=25, ownType=null, ownFilter=null){
		// console.log(target)
		if (target) {
			var embeds = []
			var embed0 = this.MEMBER_INFO_BASE
				.setDescription("Member owns for the " + F.mdLink(target.name,F.profileUrl(target))+" "+ target.type +" (sorted by most recent first):")
				.setAuthor("Team owns", "attachment://icon.png", F.teamProfileUrl(this.ds.TEAM_STATS))
				.setThumbnail(F.avatar2Url(target.avatar) || target.thumb)
				.setFooter("ℹ️  Hover over a name to see age of own [Desktop]")
			var owns
			var filteredOwns = this.ds.getTeamOwnsForTarget(target) || []
			if (target.type == "challenge"){
				embed0.attachFiles(new Attachment(`./static/img/${F.challengeCategoryNameToIconFile(target.category_name)}`, "cat.png"))
					.setThumbnail("attachment://cat.png")
			}
			if (target.type == "machine"){
				var {user, root, both} = H.deduplicateMachineOwns(filteredOwns)
				switch (ownType) {
				case "user": root = []; break
				case "root": user = []; break
				default: break
				}
				// console.log(user,root,both)
				new Array(user, root, both).forEach(arr => arr.sort((a,b)=> H.sortByZuluDatestring(a,b,"date",false)))
				H.addSubMetrics(user, root, both)
				owns = [...both, ...user, ...root]
			} else {
				owns = filteredOwns
			}
			if (["endgame", "fortress"].includes(target.type)){
				var {partial, total} = H.deduplicateSpecialOwns(filteredOwns, target)
				new Array(partial, total).forEach(arr => arr.sort((a,b)=> H.sortByZuluDatestring(a,b,"date",false)))
				H.addSubMetrics(partial, total)
				owns = [...total, ...partial]

			}
			switch (ownFilter) {
			case "last": owns = [owns.shift()]
				if (owns[0]) {
					embed0.setDescription(`${F.mdLink(target.name, F.profileUrl(target))} was owned most recently by ${F.memberToMdLink(this.ds.getMemberById(owns[0].uid))}. *[${F.timeSince(new Date(owns[0].date))}]*`)
						.setThumbnail(F.avatar2Url(this.ds.getMemberById(owns[0].uid).avatar))
						.setAuthor("Last Owned", F.avatar2Url(target.avatar), F.teamProfileUrl(this.ds.TEAM_STATS))
					return embed0
				}
				break
			case "first": owns = [owns.pop()] 
				if (owns[0]) {
					embed0.setDescription(`${F.mdLink(target.name, F.profileUrl(target))} was owned first by ${F.memberToMdLink(this.ds.getMemberById(owns[0].uid))}. *[${F.timeSince(new Date(owns[0].date))}]*`)
						.setThumbnail(F.avatar2Url(this.ds.getMemberById(owns[0].uid).avatar))
						.setAuthor("First Owned", F.avatar2Url(target.avatar), F.teamProfileUrl(this.ds.TEAM_STATS))
					return embed0
				}
				break
			default: break
			}
			
			var chunkedOwns
			if (owns.length){
				chunkedOwns = this.embedSubdivide(owns, this.ownerString, 800, 5500, 15, "type", true)
				// console.log(chunkedOwns)
				chunkedOwns.forEach((embeddableGroup, ix) => {
					if (embeddableGroup.length > 0  && embeddableGroup[0].length > 0) {
						embeds.push((ix == 0 ? embed0 : this.MEMBER_INFO_BASE)
							.attachFiles(new Attachment(F.getIcon("rank"), "rank.png"))
							.setAuthor("Team Owns", "attachment://rank.png", F.teamProfileUrl(this.ds.TEAM_STATS))
							.addFields(embeddableGroup.map((e,idx) => ({
								inline:true,
								name:`${this.E.of((["root","user"].includes(e[0].label) ? e[0].label : (e[0].label == "both" ? "complete" : "challenge")))} ${F.ownHeaderEmoji(target,e[0])}${e[0].subCount > 1 ? F.STL(` (${e[0].subIndex}-${H.last(e).subIndex})`, "s"):""}\u200B`,
								value:`${e.map(x => x.str).join("\n")}`
							}))))
					}
				})
			}
			// console.log(embeds)
			// embeds = []

			if (!(owns.length > 0)) {
				embed0.setDescription("Looks like no one on the team has owned the " + F.mdLink(target.name,F.profileUrl(target))+" "+ target.type +" yet!")
				if (target.type=="prolab" || (target.parent && target.parent.type=="prolab")){
					embed0.setDescription("🚧 Sorry, ownage data for specific Pro Lab flags is not stored in user activity streams by Hack The Box. Hopefully, a future update will fix this.")
				}
				return embed0
			}
			return embeds
		} else {
			return this.ENTITY_UNFOUND
		}
	}

	filteredTargets(targets, sortend="release date", inf={}, message={}){
		if (!Array.isArray(targets)) targets = []
		const filterBasis = inf.targetFilterBasis || []
		var inc = filterBasis.some(e => (e.cust || "").includes("incomplete"))
		var memCount = inf.memberName?.length || 0
		var owners = F.andifyList(
			(inf.memberName || []).map(
				e => F.memberToMdLink(
					this.ds.resolveEnt(e,"member",false,message),	true,
					(checkSelfName(e) ? "you" : this.ds.tryDiscordifyUid(this.ds.resolveEnt(e,"member",false,message))))),
			null,inc)
		var filterRuleDescription = filterBasis.filter(e => (e.cust && !["complete", "incomplete"].includes(e.cust) ) || e.ccat || e.bpath || e.bsub || e.blang).map(e => Object.values(e)[0]).join(", ")
		if (filterRuleDescription){
			filterRuleDescription = ` (${filterRuleDescription})`
		}
		const hasNoLimit = filterBasis.some(e => e.cust === "nolimit")
		if (inf.limit === 0 && !hasNoLimit) {
			return this.ERROR_BASE.setDescription(H.any("```css\n[ERROR: MALPRACTICE DETECTED]```", `\`\`\`css\nError: User ${F.STL(message.author.username,"bs")} appears to be broken.\`\`\``) +" Suspicious request specified **[0](http://0)** results...? " + H.any("👀","🙄","😂","👀"))
		}
		if (targets.length == 0 && inf.limit !== 0){
			var zeroEmbed = this.TARGET_INFO_BASE
				.attachFiles(new Attachment(F.getIcon("complete"), "icon.png"))
				.setAuthor("Filtered Targets", "attachment://icon.png", F.teamProfileUrl(this.ds.TEAM_STATS))
				.setDescription("_"+`${F.toTitleCase(inf.targettype)} target${(targets.length != 1 ? "s" : "")} ${filterRuleDescription}`
				+ ((memCount && filterBasis.some(e => (e.cust || "").includes("complete"))) ? ( inc ? " not yet owned by ": " completed by ")+ owners : "")
				+(sortend?.[0] ? `, sorted by ${inf.sortby?.[0] || sortend[0]} ` : " ")+"_")
			if (owners) {
				if (inc) {
					return zeroEmbed
						.addField(H.any("Legendary!",
							"Unbelievable!",
							"Incredible!!!",
							"Zany!", "Bonkers!!!", "😲", "🤯", "OMG!!!",
							"What on earth..?!"), `Looks like ${owners} ${inf.memberName.length > 1 || (memCount ==1 && checkSelfName(inf.memberName[0]))? "have" : "has"} ${memCount > 1 ? "cumulatively " : ""}${H.any("dominated","owned", "beat", "hacked")} them all! 👑\n(Is that even possible???)`)
				}
				return zeroEmbed
					.addField(H.any("Absolutely no matches found!",
						"Nothing matched!",
						"No results!!!",
						"*crickets chirp*",
						"Zero results whatsoever!"), `It appears ${owners} ${inf.memberName.length > 1 || (memCount ==1 && checkSelfName(inf.memberName[0])) ? "haven't" : "hasn't"} ${memCount > 1 ? (memCount == 2 ? "(both) " : "(all) ") : ""}${H.any("got","owned", "completed", "finished")} any of the matched targets!!! 😿`)
			}
			return zeroEmbed
		}
		var embeds = []
		var chunkedTargets = this.embedSubdivide(targets || [], this.filteredTargetString, 800, 5500, 15) || []
		chunkedTargets.forEach(embeddableGroup => {
			if (embeddableGroup.length > 0  && embeddableGroup[0].length > 0) {
				embeds.push(this.TARGET_INFO_BASE
					.attachFiles(new Attachment(F.getIcon("complete"), "icon.png"))
					.setAuthor("Filtered Targets", "attachment://icon.png", F.teamProfileUrl(this.ds.TEAM_STATS))
					.setDescription(`📊 Showing ${targets.length}${filterRuleDescription} ${inf.targettype} target${(targets.length != 1 ? "s" : "")}`
					+ ((memCount && filterBasis.some(e => (e.cust || "").includes("complete"))) ? ( inc ? " not yet owned by ": " completed by ")+ owners : "")
					+(sortend?.[0] ? `, sorted by ${inf.sortby?.[0] || sortend[0]} ` : " "))
					.addFields(embeddableGroup.map((e,idx) => ({inline: true, name:`${idx+1}/${embeddableGroup.length}`,value:`${e.map(x => x.str).join("\n")}`}))))
			}
		})
		return embeds
	}

	checkMemberOwnedTarget(member, target, flagNames=null) {
		if (member && target){
			var owns = this.ds.getMemberOwnsForTarget(member,target)
			// console.warn(owns)
			// if (flagNames.length && flagNames.some(e => e.special)){owns = owns.filter(own => flagNames.some(f => f.special.toLowerCase() == own.flag_title.toLowerCase()))}
			// console.log(owns)
			if (owns) {
				var confirm
				switch (target.type) {
				case "machine":
					confirm = (owns.some(m => m.type == "root") ? H.any("Yep! ", "Indeed, ", "Mhm, ", "W00t! ", "Affirmative - ", "Yup! ", "It looks like ", "Yes. ") : H.any("Partial ownage detected: ", "We're halfway there: ", ""))
					+ F.mdLink((member.self ? "You" : this.ds.tryDiscordifyUid(member.id)), F.profileUrl(member), true, "View on HTB")
					+ ` ${H.any("got","owned", "beat", "got")} ` + (owns.some(m => m.type == "user") ? "user" : "") + (owns.length > 1 ? " and root" : ((owns.some(m => m.type == "root") ? H.any("system","root") : ""))) + " on "
					+ F.mdLink(target.name,F.profileUrl(target),true, "View on HTB") + " "
					+ H.any("(although not without a serious fight)",
						`${H.any("after","following")} a legendary ${(Math.floor(Math.random() * 24)+24).toString()}-hour struggle`,
						"after a hair-pulling effort",
						`after a mere ${Math.floor(Math.random() * 60)} minutes of trial and error`,
						"after significant effort",
						"after a ton of hard work",
						"after gallons of coffee and more than one failed relationship", "", "")
					+ `. *[${F.timeSince(new Date(owns[owns.length-1].date))}]*.`
					break
				case "challenge":
					confirm =  (H.maybe(0.8) ? H.any("Yep! ", "Indeed, ", "Mhm, ", "W00t! ", "Affirmative - ", "Yup! ", "It looks like ") : "Yes. ")
					+ F.mdLink((member.self ? "You" : this.ds.tryDiscordifyUid(member.id)), F.profileUrl(member), true, "View on HTB") + " "
					+ H.any("owned","completed", "finished") + " " + F.mdLink(target.name,F.profileUrl(target),true, "View on HTB") + " "
					+ H.any("(although not without a monstrous fight)",
						`${H.any("after","following")} a legendary ${Math.floor(Math.random() * 24)+24}-hour struggle`,
						"after a hair-pulling effort",
						`after a mere ${Math.floor(Math.random() * 60)} minutes of trial and error`,
						"after significant effort",
						"after a ton of hard work",
						"after gallons of coffee and at least one wrecked relationship", "", "") + `. *[${F.timeSince(new Date(owns[owns.length-1].date))}]*.`
					break
				case "endgame": case "fortress": case "flag":
					if (target.parent){
						flagNames = [target.name]
						target = target.parent
					}
					if (owns.length){
						confirm = `Yep${owns.length < Object.keys(target.flags).length && !flagNames.length? " (at least partially) -- " : ", "}${F.mdLink((member.self ? "You" : this.ds.tryDiscordifyUid(member.id)), F.profileUrl(member), true, "View on HTB")} got ` +
										`flag${owns.length>1?"s":""} ${F.andifyList(owns.map(o => `\`${o.flag_title}\``))} on ${F.mdLink(target.name,F.profileUrl(target),true, "View on HTB")}.`
					} else {
						confirm = `It doesn't seem like ${F.mdLink((member.self ? "You" : this.ds.tryDiscordifyUid(member.id)), F.profileUrl(member), true, "View on HTB")} got ` +
										` flag${flagNames.length>1?"s":""} ${F.andifyList(flagNames.map(o => `\`${o.special}\``),null,true)} on ${F.mdLink(target.name,F.profileUrl(target),true, "View on HTB")}.`
					}
					break
				case "prolab": {
					const progress = this.ds.getMemberLabProgressEntry(member, target)
					const pct = progress ? Number(progress.completion_percentage) : 0
					const memberLink = F.mdLink((member.self ? "You" : this.ds.tryDiscordifyUid(member.id)), F.profileUrl(member), true, "View on HTB")
					const targetLink = F.mdLink(target.name, F.profileUrl(target), true, "View on HTB")
					if (pct > 0) {
						confirm = `${memberLink} has ${F.progressBar(pct)} (${pct}%) progress on ${targetLink}.`
					} else if (owns.some((o) => o.flag_title)) {
						confirm = `Yep, ${memberLink} got flag${owns.length > 1 ? "s" : ""} ${F.andifyList(owns.map((o) => `\`${o.flag_title}\``))} on ${targetLink}.`
					} else {
						confirm = "🚧 Sorry, ownage data for specific Pro Lab flags is not stored in user activity streams by Hack The Box. Hopefully, a future update will fix this."
					}
					break
				}
				default: break
				}
				var embed = this.MEMBER_INFO_BASE
					.setAuthor("Ownage Check", F.avatar2Url(member.avatar), F.memberProfileUrl(member))
					.setThumbnail(F.avatar2Url(target.avatar))
					.setDescription(confirm)
				if (target.type == "challenge"){
					embed.attachFiles(new Attachment(`./static/img/${F.challengeCategoryNameToIconFile(target.category_name)}`, "cat.png"))
						.setThumbnail("attachment://cat.png")
				}
				return embed
			} else {
				var reject = H.any("NOP, ", "Nope, ", "No, ", "It seems like ")
				+ F.mdLink((member.self ? "you" : this.ds.tryDiscordifyUid(member.id)), F.profileUrl(member), true, "View on HTB")
				+ " didn't " + (target.type == "machine" ? `get user or ${H.any("root", "system")} yet on `: H.any("complete","manage to finish", "try", "own")) + " "
				+ F.mdLink(target.name,F.profileUrl(target),true, "View on HTB") + "." + (H.maybe(0.3) ? "\nThere's always tomorrow!" : "" )
				var embed2 = this.MEMBER_INFO_BASE
					.setColor(F.COL.NUGGET_YELLOW)
					.setAuthor("Ownage Check", F.avatar2Url(member.avatar), F.memberProfileUrl(member))
					.setThumbnail(F.avatar2Url(target.avatar))
					.setDescription(reject)
				if (target.type == "challenge"){
					embed2.attachFiles(new Attachment(`./static/img/${F.challengeCategoryNameToIconFile(target.category_name)}`, "cat.png"))
						.setThumbnail("attachment://cat.png")
				}
				return embed2
			}
		}
	}
	

	memberIncompleteTargets() {


	}

	memberCompletedTargets() {

	}

	binClock(imageData){
		if (imageData){
			let buf = new Buffer.from(imageData, "base64")
			return this.CHART_BASE
				.setTitle("Gentooman's Fabulous Rasterized Binary Clock")
				.setDescription(`It isn't every day that you see a clock quite as fantastic as this one, a rasterized binary blockbuster sponsored by **[Gentooman](https://app.hackthebox.com/profile/27356)**.\nThe current time (here in serverland) is ${(new Date()).toUTCString()}`)
				.setThumbnail("https://www.hackthebox.com/storage/avatars/9b4214468e76c630a5c211e0e5dfcb7a.png")
				.attachFiles([{ name: "chart.png", attachment: buf }]).setImage("attachment://chart.png")
		}
		return this.ENTITY_UNFOUND
	}

	memberActivity(member=null, limit=500, typeFilter=null, sortOrder, sortBy=null, imageData=null){
		if (member) {
			var embeds = []
			var activityEmbed = this.MEMBER_INFO_BASE.attachFiles(new Attachment(`./static/img/${F.challengeCategoryNameToIconFile("OSINT")}`, "icon.png"))
				.setTitle(this.ds.tryDiscordifyUid(member.id, member.self))
				.setDescription("*Filtered activity stream + graph for user " + F.memberToMdLink(member, true)+ "*.")
				.setAuthor("Member activity stream", "attachment://icon.png", F.teamProfileUrl(this.ds.TEAM_STATS))
				.setThumbnail(F.avatar2Url(member.avatar))
			if (imageData) {
				activityEmbed.attachFiles([{ name: "chart.png", attachment: imageData }]).setImage("attachment://chart.png")
			}
			embeds.push(activityEmbed)
			var filteredOwns = this.ds.filterMemberOwns(member.id, typeFilter, sortBy, sortOrder, limit)
			if (filteredOwns.length){
				var chunkedOwns = this.embedSubdivide(filteredOwns, this.achievementString, 800, 5500, 15)
				console.log(chunkedOwns)
				chunkedOwns.forEach(embeddableGroup => {
					if (embeddableGroup.length > 0) {
						embeds.push(this.MEMBER_INFO_BASE
							.setDescription("Recent owns for this member.")
							.addFields(embeddableGroup.map((e,idx) => ({name:(idx == 0 ? "`[...List Data...]`":"`━━━━━━━━ ◦ ❖ ◦ ━━━━━━━━`"),value:`\`\`\`css\n${e.map(x => x.str).join("\n")}\n\`\`\``}))))
					}
				})
			}
			return embeds
		} else {
			return this.ENTITY_UNFOUND
		}
	}

	/**
	 * Processes some array of objects into strings, outputting a 3d array with the structure:
	 * Array       = Embed[] - An array of embeds.
	 * Array[*]    = Field[] - An array of fields meant for one embed.
	 * Array[*][*] = Fieldstring[]- An array of strings meant for one field.
	 * @param {*} array - The array of objects to be consumed by processor.
	 * @param {*} processor - The function that consumes the object and outputs a string.
	 * @param {*} fieldCharLimit - The character limit per embed field.
	 * @param {*} embedCharLimit - The character limit for the entire embed.
	 * @param {*} padding - Padding / tolerance, per field. (Basically subtracts from the char limits)
	 */
	embedSubdivide(array, processor, fieldCharLimit, embedCharLimit, padding = 0, key=null, mixedMode = false){
		var sum = padding
		var lastKey
		if (array.length){
			lastKey = array[0][key]
		}
		var totSum = 0
		var index3d = 0
		var index2d = 0
		var outArrays = [[[]]]
		array.forEach(function (item, idx) {
			//console.log(this, item)
			var outString = processor.call(this, (item.params || item))
			//console.log(outString)
			if (totSum + outString.length + (padding * outArrays.length) > embedCharLimit) {
				index2d += 1
				index3d = 0
				totSum = outString.length
				sum = outString.length
				outArrays.push([])
				outArrays[index2d][index3d]=[]
				outArrays[index2d][index3d].push({idx:idx,subIndex:item.subIndex, subCount:item.subCount, str:outString,label:(key ? item[key] : null)})
			} else {
				if (sum + outString.length < fieldCharLimit && !(mixedMode? item[key] != lastKey : false )) {
					outArrays[index2d][index3d].push({idx:idx,subIndex:item.subIndex, subCount:item.subCount,str:outString,label:(key ? item[key] :  null)})
					sum += outString.length
					totSum += outString.length
				} else {
					index3d += 1
					outArrays[index2d][index3d]=[]
					sum = outString.length
					totSum += outString.length
					outArrays[index2d][index3d].push({idx:idx,subIndex:item.subIndex, subCount:item.subCount,str:outString,label:(key ? item[key] : null)})
				}
			}
			lastKey = item[key]
			
		}, this)
		return outArrays
	}

	memberRank(member) {
		// console.log(member)
		if (member) {
			const embed = this.MEMBER_RANK_BASE.setTitle(this.ds.tryDiscordifyUid(member.id, member.self))
			const authorIcon = F.memberTeamAvatarUrl(member)
			if (authorIcon) {
				embed.setAuthor("Member Rank", authorIcon, "")
			} else {
				embed.setAuthor("Member Rank")
			}
			const thumb = F.avatarFullUrl(member)
			if (thumb) embed.setThumbnail(thumb)
			return embed
				.setDescription(`Global Rank: ${F.memberToMdLink(member, true, member.ranking)}\nTeam Rank:  ${F.memberToMdLink(member, true, this.ds.getMemberTeamRankById(member.id))}`)
				.setFooter(`ℹ️  Rank data last updated ${F.timeSince(this.ds.LAST_UPDATE)}`)
		} else {
			return this.ENTITY_UNFOUND
		}

	}


	/* Formatters */

	ownString(users, roots, challs) {
		return (users ? "💻 " + users : "") + (users && roots ? " " : "")
			+ (roots ? "👩‍💻 " + roots : "") + (roots && challs ? " " : "")
			+ (challs ? "⚙️ " + challs : "") + (roots + users + challs > 0 ? "\n" : "")
	}

	achievementString(achievement) {
		const {object_type: type, type: t, name, date} = achievement
		switch (type) {
		case "machine":	  return `[${F.timeSinceSmall(new Date(date))}] #Box ${name} [${(t == "user" ? "U" : "R")}]`
		case "challenge":	return `[${F.timeSinceSmall(new Date(date))}] #Chl ${name} [${achievement.challenge_category}]`
		case "endgame":		return `[${F.timeSinceSmall(new Date(date))}] #End ${name} ["${achievement.flag_title.substring(0,18)+(achievement.flag_title.length > 18 ? "…" : "")}"]`
		case "fortress":	return `[${F.timeSinceSmall(new Date(date))}] #Frt ${name} ["${achievement.flag_title.substring(0,18)+(achievement.flag_title.length > 18 ? "…" : "")}"]`
		case "prolab":		return `[${F.timeSinceSmall(new Date(date))}] #Pro ${name} ["${achievement.flag_title.substring(0,18)+(achievement.flag_title.length > 18 ? "…" : "")}"]`
		default:	return ""
		}
	}

	ownerString(achievement) {
		console.log(achievement)
		const {object_type: type, type: t, name, progress, date, uid} = achievement
		var member = this.ds.getMemberById(uid)
		switch (type) {
		case "endgame": case "fortress": case "prolab":
			return F.mdLink(`\`${t == "partial" ? `${F.STL(progress.captured,"bs")}/${F.STL(progress.total,"bs")}`: F.STL("ALL","bs")} 🚩\` ${this.ds.tryDiscordifyUid(member.id)}`,F.profileUrl(member), true, F.timeSinceSmall(new Date(date)))
		default: break
		}
		return F.mdLink(member.name,F.profileUrl(member), true, F.timeSinceSmall(new Date(date)))
	}

	filteredTargetString(target) {
		//console.log(target)
		switch (target.type) {
		case "machine":	  return `${this.E.of(target.os)}${this.E.of(F.targetDifficultyToEmojiName(target))}${this.E.of(F.targetRatingToEmojiName(target))}` + " " + F.mdLink(`\`${target.name}\``, F.profileUrl(target), false, target.os)
		case "challenge":	return `${this.E.of(target.category_name)}${this.E.of(F.targetDifficultyToEmojiName(target))}${this.E.of(F.targetRatingToEmojiName(target))}` + " " + F.mdLink(`\`${target.name}\``, F.profileUrl(target), false, target.category_name)
		case "endgame":		return `${this.E.of("endgame")}` + " [`"+target.name+"`]("+F.profileUrl(target)+")"
		case "fortress":	return `${this.E.of("fortress")}` + " [`"+target.name+"`]("+F.profileUrl(target)+")"
		case "prolab": {
			const tier = target.mini ? F.STL("mini", "s") : F.STL("standard", "n")
			return `${this.E.of(target.name.toLowerCase())} ${tier} ` + F.mdLink(`\`${target.name}\``, F.profileUrl(target), false, tier)
		}
		default: return ""
		}
		// return F.mdLink(target.name,"http://0", true, F.timeSinceSmall(new Date(date)))
	}


	bloodString(users, roots, challs) {
		return (users ? "🔺 " + users : "") + (users && roots ? " " : "")
			+ (roots ? "🩸 " + roots : "") + (roots && challs ? " " : "")
			+ (challs ? "⭕ " + challs : "") + (roots || users || challs ? "\n" : "")
	}

	socialString(github, linkedin, twitter, website) {

		return [(github ? F.mdLink("GitHub", F.safeUrl(github), true) : ""),
			(linkedin ? F.mdLink("LinkedIn", F.safeUrl(linkedin), true) : ""), 
			(twitter ? F.mdLink("Twitter", F.safeUrl(twitter), true) : ""),
			(website ? F.mdLink("Website", F.safeUrl(website), true) : "")].filter(e => e).join(" | ") + (github || linkedin || twitter || website ? "\n" : "")
	}

	teamSocialString(twitter, facebook, discord) {
		return (twitter ? F.mdLink("Twitter", F.safeUrl(twitter), true) : "") + (twitter && facebook ? " | " : "")
			+ (facebook ? F.mdLink("Facebook", F.safeUrl(facebook), true) : "") + (facebook && discord ? " | " : "")
			+ (discord ? F.mdLink("Discord", F.safeUrl(discord), true) : "") + (twitter || facebook || discord ? "\n" : "")
	}


	/* PRETTY CHARTS */


	memberAchievementTimelineChart(member, term, chartImageBuffer) {
		var embed = this.CHART_BASE
			.setDescription(`Achievement progress chart for **${member.name}** over **${term}**.`)
			.setTitle(`User Achievement Timeline for ${member.name} [${term}]`)
		if (chartImageBuffer) {
			embed.attachFiles([{ name: `chart-${member.id}-${term}.png`, attachment: chartImageBuffer }])
				.setImage(`attachment://chart-${member.id}-${term}.png`)
		}
		return embed
	}

	/** REALTIME PUSHER EVENT NOTIFICATIONS */

	pusherOwn(member, target, type, sub, blood=false, memberLabel=null) {
		const resolveType = type === "starting_point" ? "machine" : type
		if (!target || typeof target === "string") {
			target = this.ds.resolveEnt(target, resolveType)
		}
		if (!member || !target){
			return this.ENTITY_UNFOUND
		}
		const displayName = memberLabel || this.ds.tryDiscordifyUid(member.id) || member.name
		const authorBits = this._pusherOwnAuthor(type, sub, blood)
		const description = this._pusherOwnDescription(displayName, target, type, sub, blood)
		var pb = this.PUSHER_BASE
			.setAuthor(authorBits.title, F.avatarFullUrl(member), "")
			.setThumbnail(this._pusherOwnThumbnail(target, member, type))
			.setColor(this._pusherOwnColor(type, blood))
			.setDescription(description)
			.setFooter(`ℹ️  Source: ${F.STL("Shoutbox", "bs")}`)
		if (target.type == "challenge") {
			pb.attachFiles(new Attachment(`./static/img/${F.challengeCategoryNameToIconFile(target.category_name)}`, "cat.png"))
				.setThumbnail("attachment://cat.png")
		}
		return pb
	}

	_pusherOwnAuthor(type, sub, blood) {
		if (blood) {
			return { title: `🩸 ${F.toTitleCase(type || "Unknown")} first blood` }
		}
		if (type === "fortress" || type === "endgame" || type === "prolab") {
			return { title: `${F.special2Proper(type)} flag captured` }
		}
		if (type === "starting_point") {
			return { title: `Starting Point ${sub || "own"}` }
		}
		if (type === "challenge") {
			return { title: "Challenge solved" }
		}
		return { title: `${F.toTitleCase(type || "Unknown")} ${["root", "user"].includes(sub) ? sub : ""} own`.trim() }
	}

	_pusherOwnDescription(displayName, target, type, sub, blood) {
		const targetLink = F.mdLink(target.name, F.profileUrl(target))
		if (["fortress", "endgame", "prolab"].includes(type) && sub && !["fortress", "endgame", "prolab"].includes(sub)) {
			const progress = this._labProgressLine(target)
			return `${displayName} captured flag \`${sub}\` on ${targetLink}.${progress}${H.maybe(0.2) ? H.any(" Nice work! 🙂", "!", ". Congrats! 🥳") : ""}`
		}
		if (type === "starting_point") {
			return `${displayName} owned ${sub || "user"} on Starting Point box ${targetLink}.`
		}
		return `${displayName} ${blood ? "got" : "owned"} ${(["root", "user"].includes(sub)? sub + (blood?" blood":"") + " on" : "")} ${targetLink}${(target.type == "challenge" ? " from the *"+target.category_name+"* category":"")}${(H.maybe(0.2) ? H.any(". Nice work! 🙂", ". **Why is all the RUM GONE!!!!**", ", woohoo!!", "!", ". Congrats! 🥳") : "")}`
	}

	_labProgressLine(target) {
		const flags = target.flags ? Object.keys(target.flags) : []
		if (!flags.length) return ""
		const owns = this.ds.getTeamOwnsForTarget(target) || []
		const captured = new Set(owns.map(o => String(o.flag_title || "").toLowerCase()).filter(Boolean))
		return `\nProgress: **${captured.size}/${flags.length}** flags captured by the team.`
	}

	_pusherOwnThumbnail(target, member, type) {
		if (target.avatar || target.thumb) {
			return F.avatar2Url(target.avatar) || target.thumb
		}
		if (["fortress", "endgame", "prolab"].includes(type)) {
			return F.avatar2Url(target.avatar) || (member.team ? F.avatar2Url(member.team.avatar) : F.avatarFullUrl(member))
		}
		return member.team ? F.avatar2Url(member.team.avatar) : F.avatarFullUrl(member)
	}

	_pusherOwnColor(type, blood) {
		if (blood) return F.COL.MALWARE_RED
		if (type === "launch") return F.COL.HTB_GREEN
		if (type === "challenge") return F.COL.AZURE
		if (["fortress", "endgame", "prolab"].includes(type)) return F.COL.NUGGET_YELLOW
		return H.any(...Object.values(F.COL))
	}

	pusherTeamNotification(event, memberLabel=null) {
		const displayName = memberLabel || (event.uid ? this.ds.tryDiscordifyUid(event.uid) : "Someone")
		const embed = this.PUSHER_BASE
			.setColor(F.COL.AQUAMARINE)
			.setFooter(`ℹ️  Source: ${F.STL("HTB Notifications", "bs")}`)
		switch (event.type) {
		case "badge":
			return embed
				.setAuthor("Badge earned 🏅", this.ds.TEAM_STATS?.avatar_url || undefined)
				.setDescription(`${displayName || "A team member"} earned the badge **${event.target || "Unknown"}**.`)
		case "respect":
			return embed
				.setAuthor("Respect received ⭐", this.ds.TEAM_STATS?.avatar_url || undefined)
				.setDescription(`${displayName || "A team member"} received respect on HTB.`)
		case "rank_up":
			return embed
				.setAuthor("Rank milestone 📈", this.ds.TEAM_STATS?.avatar_url || undefined)
				.setDescription(`${displayName || "A team member"} reached a new rank milestone on HTB.`)
		case "join":
			return embed
				.setAuthor("Team member joined HTB 👋", this.ds.TEAM_STATS?.avatar_url || undefined)
				.setDescription(`${displayName || "A team member"} joined Hack The Box.`)
		default:
			return embed
				.setAuthor("HTB notification", this.ds.TEAM_STATS?.avatar_url || undefined)
				.setDescription(event.markdown || "New HTB notification.")
		}
	}

	formatMsRemaining(ms) {
		const sec = Math.max(0, Math.floor(Number(ms) / 1000))
		const days = Math.floor(sec / 86400)
		const hours = Math.floor((sec % 86400) / 3600)
		const mins = Math.floor((sec % 3600) / 60)
		if (days > 0) return `${days}d ${hours}h`
		if (hours > 0) return `${hours}h ${mins}m`
		return `${mins}m`
	}

	htbTokenStatus(status) {
		const embed = status.expired || !status.hasAccessToken
			? this.ERROR_BASE
			: status.expiringSoon
				? this.MEMBER_RANK_BASE
				: this.TEAM_INFO_BASE

		const lines = []
		if (!status.hasAccessToken) {
			lines.push("**Status:** missing access token")
		} else if (status.expired) {
			lines.push("**Status:** expired")
		} else if (status.expiringSoon) {
			lines.push(`**Status:** expiring soon (auto-refresh within ${status.expiryBufferSec}s buffer)`)
		} else {
			lines.push("**Status:** OK")
		}

		if (status.accessExpiresAtUtc) {
			lines.push(`**Access expires:** ${status.accessExpiresAtUtc}`)
		} else if (status.hasAccessToken) {
			lines.push("**Access expires:** unknown (JWT has no `exp` claim)")
		}

		if (status.msUntilExpiry != null && status.msUntilExpiry > 0) {
			lines.push(`**Time remaining:** ${this.formatMsRemaining(status.msUntilExpiry)}`)
		}

		lines.push(`**Auth mode:** \`${status.authMode || "oauth_refresh"}\``)
		lines.push(`**Refresh token:** ${status.hasRefreshToken ? "configured" : "missing"}`)
		lines.push(`**Persistence:** ${status.persistenceSource || "environment"}`)
		if (status.tokenFilePath) {
			lines.push(`**Token file:** \`${status.tokenFilePath}\``)
		}
		if (status.envFilePath) {
			lines.push(`**Env sync:** \`${status.envFilePath}\``)
		}

		if (status.authFailurePending) {
			lines.push("", `**Pending auth error:** ${status.authFailureMessage || "sync or refresh failed"}`)
		}

		lines.push(
			"",
			"_OAuth refresh runs automatically before expiry. Admin DM: `seven htb token set <access> <refresh>` (recommended) or `seven htb token set <refresh>` / `seven htb token refresh`. Capture a fresh pair from DevTools → login/refresh; each use invalidates the previous refresh token._"
		)

		return embed
			.setAuthor("HTB OAuth token status", this.ds.TEAM_STATS?.avatar_url || undefined)
			.setDescription(lines.join("\n"))
	}

	pusherStatus(status) {
		const lines = [
			`**Pusher state:** \`${status.pusherState}\` (${status.pusherHealthy ? "healthy" : "degraded"})`,
			`**Queued announces:** ${status.queueSize}`,
			`**Fallback poll:** ${status.lastFallbackPollAt || "never"}${status.lastFallbackError ? ` (last error: ${status.lastFallbackError})` : ""}`,
		]
		if (status.lastFallbackPollStats) {
			const s = status.lastFallbackPollStats
			lines.push(`**Last poll:** ${s.announced} announced, ${s.skipped} skipped, ${s.total} API items`)
		}
		lines.push("", "**Recent events (memory):**")
		if (!status.lastEvents?.length) {
			lines.push("_No Pusher events recorded yet._")
		} else {
			status.lastEvents.forEach(evt => {
				const note = evt.note ? ` (${evt.note})` : ""
				const id = evt.id ? `#${evt.id} ` : ""
				lines.push(`• ${id}\`${evt.at}\` ${evt.type || "?"} ${evt.target || ""}${evt.blood ? " 🩸" : ""}${note}`)
			})
		}
		return this.PUSHER_BASE
			.setAuthor("Pusher status", this.ds.TEAM_STATS?.avatar_url || undefined)
			.setDescription(lines.join("\n"))
	}

	pusherHistory(rows, meta = {}) {
		const lines = []
		if (meta.memberFilter) {
			lines.push(`Filter: **${meta.memberFilter}**`)
		}
		if (meta.persisted === false) {
			lines.push("_Notification history is unavailable (database store not initialized)._")
		} else if (!rows?.length) {
			lines.push("_No notification events stored yet._")
		} else {
			rows.forEach(row => {
				const id = row.id != null ? `#${row.id}` : "?"
				const member = row.member_name || (row.uid ? `uid:${row.uid}` : "?")
				const posted = row.announced ? "✓" : "·"
				const note = row.note ? ` _(${row.note})_` : ""
				const at = row.event_at ? new Date(row.event_at).toISOString() : "?"
				lines.push(`${posted} **${id}** \`${at}\` **${member}** ${row.event_type || "?"} ${row.target || ""} ${row.flag || ""}${row.blood ? " 🩸" : ""}${note}`)
			})
		}
		lines.push("", "_✓ = posted to announce channel · `seven pusher repost <id>` or `seven pusher repost last`_")
		return this.PUSHER_BASE
			.setAuthor("Notification history", this.ds.TEAM_STATS?.avatar_url || undefined)
			.setDescription(lines.join("\n"))
	}

	teamActivity(rows, meta = {}) {
		const days = meta.days || 7
		if (meta.error === "no_team") {
			return this.TEAM_INFO_BASE
				.setTitle("Team activity unavailable")
				.setDescription("HTB team data is not loaded yet. Try `seven force update` or wait for the next scheduled sync.")
		}
		if (meta.error === "api_unavailable") {
			return this.TEAM_INFO_BASE
				.setTitle("Team activity unavailable")
				.setDescription("Could not fetch team activity from HTB (auth or endpoint issue). Check OAuth tokens with `seven htb token status`.")
		}
		const lines = []
		if (!rows?.length) {
			lines.push(`_No team activity in the last ${days} days._`)
		} else {
			rows.forEach(row => {
				const at = row.date || "?"
				const flag = row.ownType && row.ownType !== row.objectType ? ` (${row.ownType})` : ""
				const blood = row.firstBlood ? " 🩸" : ""
				lines.push(`\`${at}\` **${row.memberName}** ${row.objectType || "?"} **${row.targetName}**${flag}${blood}`)
			})
		}
		lines.push("", `_Showing up to ${rows?.length || 0} recent owns (last ${days} days)._`)
		return this.TEAM_INFO_BASE
			.setAuthor("Team activity", this.ds.TEAM_STATS?.avatar_url || undefined)
			.setDescription(lines.join("\n"))
			.setFooter(`ℹ️  Live data from HTB team/activity · last ${days} days`)
	}

	teamActivitySyncPreview({ stats = {}, sample = [], days = 7, mode = "silent", error = null } = {}) {
		if (error === "no_team") {
			return this.TEAM_INFO_BASE
				.setTitle("Team activity sync unavailable")
				.setDescription("HTB team data is not loaded yet. Try `seven force update` or wait for the next scheduled sync.")
		}
		if (error === "api_unavailable") {
			return this.TEAM_INFO_BASE
				.setTitle("Team activity sync unavailable")
				.setDescription("Could not fetch team activity from HTB (auth or endpoint issue). Check OAuth tokens with `seven htb token status`.")
		}
		if (error === "auth_blocked") {
			return this.TEAM_INFO_BASE
				.setTitle("Team activity sync unavailable")
				.setDescription("HTB OAuth auth is blocked. Run `seven htb token set <refresh>` then retry.")
		}
		const scopeLabel = mode === "silent" ? "not yet recorded" : "not yet posted to announce channel"
		const lines = []
		if (!stats.missing && !stats.total) {
			lines.push(
				`_HTB returned no team activity for the last ${days} days._`,
				"The `team/activity` window may be empty or stale. Retry with a wider window:",
				`\`team activity sync${mode === "silent" ? "" : " publish"} ${mode === "silent" ? "30" : "5 30"}\``
			)
		} else if (!stats.missing) {
			lines.push(`_No missing owns ${scopeLabel} in the last ${days} days._`)
		} else {
			const publishing = stats.publishing ? ` · **${stats.publishing}** to publish now` : ""
			lines.push(
				`**${stats.missing}** own(s) ${scopeLabel} (last ${days} days).`,
				`**${stats.known}** already known · **${stats.total}** raw API items scanned${publishing}.`
			)
			if (sample.length) {
				const orderHint = mode === "publish" ? "oldest first in queue; publish takes the most recent" : "oldest first"
				lines.push("", `**Preview (${orderHint}):**`, ...sample)
				if (stats.missing > sample.length) {
					lines.push(`_…and ${stats.missing - sample.length} more._`)
				}
			}
		}
		const hints = {
			silent: "`team activity sync publish` — post last 5 to announce · `team activity sync publish-all` — post all (throttled)",
			publish: "Publishing the **most recent** missing owns to the announce channel.",
			publishAll: "Publishing **all** missing owns to the announce channel (throttled).",
		}
		if (hints[mode] && stats.missing) {
			lines.push("", hints[mode])
		}
		return this.TEAM_INFO_BASE
			.setAuthor("Team activity sync", this.ds.TEAM_STATS?.avatar_url || undefined)
			.setDescription(lines.join("\n"))
			.setFooter(`ℹ️  team/activity vs seven_notification_events · last ${days} days`)
	}

	pusherNotif(event, memberLabel=null) {
		var {markdown:md, target} = event
		target = target ? this.ds.getMachineByName(target) : null
		var embed = this.PUSHER_BASE
			.setColor(H.any(...Object.values(F.COL)))
			.setFooter(`ℹ️  Source: ${F.STL("Shoutbox", "bs")}`)
		switch (event.type) {
		case "launch":
			embed.setAuthor("Machine Launch 🎁", "attachment://type.png", F.profileUrl(target) )
				.attachFiles(new Attachment(F.getIcon(target.type || "machine"), "type.png"))
				.setThumbnail(F.avatarFullUrl(target))
				.setColor(F.COL.HTB_GREEN)
				.setDescription(F.targetLink(target)
					+	H.any(" is going live now! 🩸",
						" is available as of now!",
						" is online.",
						" is green for go. 🟢",
						" just went online.",
						" just went live.",
						" is now in operation.",
						" is go for launch! 🚀",
						" going live now...",
						" just launched. 👩‍🚀",
						" online now.")
					+ (H.maybe(0.3) ? "\n" + H.any(
						"Let's get to it!",
						"Who's on blood duty this week?? ❤",
						"You know what to do!",
						"It's time to show them how it's done!!!",
						"Time to pwn!",
						"Roll up your sleeves and get hacking! 💪",
						"Get to it!",
						"What are you waiting for? 🍉",
						"Let's go for blood!",
						"Who's up for first blood?",
						"Anyone down to go for blood?",
						"It's go time!",
						"Show them who's boss!",
						"It's now or never.",
						"Watermelon time!",
						"Ready when you are! 🍉") + (H.maybe(0.5) ? "\n(Real talk, " + H.any(
						"**[TheATeam](https://www.hackthebox.com/home/teams/profile/1750 'View on HTB')**",
						" team **[BirdsArentReal](https://www.hackthebox.com/home/teams/profile/1709 'View on HTB')**",
						"**[TheWINRaRs](https://www.hackthebox.com/home/teams/profile/2710 'View on HTB') team**",
						"the **[AlphaPwners](https://www.hackthebox.com/home/teams/profile/673 'View on HTB')** team",
						"**[xct](https://app.hackthebox.com/users/13569 'View on HTB')**",
						"**[snowscan](https://app.hackthebox.com/users/9267 'View on HTB')**",
						"**[InfoSecJack ](https://app.hackthebox.com/users/52045 'View on HTB')**",
					) + " is probably going to get the glory. But we'll have more fun!) 🍉" : "") : "")
				)
			break
	
		default:
			embed.setAuthor("Pusher notification", this.ds.TEAM_STATS.avatar_url)
				.attachFiles(new Attachment(`./static/img/${F.challengeCategoryNameToIconFile("Hardware")}`, "notif.png"))
				.setThumbnail("attachment://notif.png")
				.setDescription(md)
			break
		}
		return embed
	}
	
	
}

module.exports = {
	HtbEmbeds: HtbEmbeds
}

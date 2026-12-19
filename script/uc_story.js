/* ══════════════════════════════════════════════════════════════════════
   script/uc_story.js —— 地下古城 → 深淵樹海（12-14，A.L. 的稿，台詞一字未改）
   ──────────────────────────────────────────────────────────────────────
   ⚠ 取代「羅賽爾廢城」那一套（`town.js` 的 `DM_ALTAR_MAIN`／四座小祭壇）—— A.L. 12-14：「羅賽爾廢城劇本作廢」。
     廢城的降落點已關（flight `PLACES` 的 `openFlag:'dunmor_open'`，沒有人插）。

   整段分兩半：
   · **飛行頁那一半**（`flight/index.html` 的 `UC_STORY` 區塊）：出航對白 → 樹海上升氣流無法降落 →
     阿爾尼塔／阿爾尼蘭島 → 依航線感知出現地下古城入口 → 地底河 → 第一場戰鬥（蟲，無諾薇兒）→
     古代都市的樹寄生龍戰 → 「先試著靠岸吧」→ 飛到大樹旁的平台 ⇒ 交棒到這裡（`__tivotFlight.scene('uc_altar')`）。
   · **這一半**：主線 scene `uc_altar`（`script/mainScript.js` 掛上）演祭壇平台 → 升降梯平台戰 → 到站；
     之後是探索地圖 `uc_crown`（town.js）的兩段：林間空地 → 點亮祭壇 → 米夏與紫月軍 → 護衛戰 → 米夏戰 → 刺穿插圖 → 安雅決定去帝都 →
     出航（`uc_crown` 的 `sailXY`，深淵樹海上空）→ 飛行頁 `crFlightMaybe` 演「那麼，船頭向東。」（那一拍插 `undercity_done`）。

   ⚠ 稿上的寫法怎麼解（回報 A.L. 時一起列）：
     · 「（主角空白）……」＝主角的空白對話框（`PLAYER blank`）；後面那半句是他心裡的話，**不印出來**（同全專案慣例）。
     · 「安：」後面空白＝安雅上台、不說話（空台詞，立繪照放）。
     · 「Se_march」＝`se_troops`（行軍聲循環，同廢城那一版）；斬殺音＝`se_slash`；入鞘＝`se_swordcease`；
       拔刀＝`se_sworddraw`；上膛＝`se_weapon_reload`；機械音＝`se_kerberos_gear`；龍吟＝`se_enemy_dragonroar`；
       震動／轟鳴＝`se_earthquake`；腳步＝`se_steps`。
     · 「混沌感知動畫」＝既有的 `fx:'sense'`（台上一律清空，引擎那一道門）。
     · 主角被刺穿插圖＝既有的 `038_mishasting`（廢城那一版 A.L. 交的同一張）。
     · 米夏的差分：「如未於東泊遭遇米夏」→ 沒有那一夜（`ep_night_mi_done` 沒插）＝短的那句；
       另一句＝有那一夜。⚠ 兩行稿上都寫「未」，我的判讀，等 A.L. 確認。
   ⚠ 背景、升降梯平台戰的戰鬥背景都是**佔位**（清單見 HANDOFF／回報）。
   ══════════════════════════════════════════════════════════════════════ */

/* ⚠ helper 全部包在 IIFE 裡：lint（tools/script_lint.py）把劇本檔串成一支跑，與 town.js 的 `N`／`ren` 同名會撞。 */
export const UC_CROWN_XY = { x:510, y:702 };
const UC_LINES = (()=>{
const N = who => (expr, text, extra) => Object.assign(
  { speaker:who, text:text||'', portrait:{ char:who, expr:expr||null, show:!(extra && extra.show===false) } }, extra||{});
const ren = N('RENNA'), nou = N('NOUVELLE'), sor = N('SORANA'), any = N('ANYA'), mis = N('MISHA'), rtn = N('RETAINER');
const blank = extra => Object.assign({ speaker:'PLAYER', blank:true }, extra||{});
const beat  = extra => Object.assign({ speaker:'NARRATION', text:'' }, extra||{});
const RELOADS = [{ n:'se_weapon_reload' }, { n:'se_weapon_reload', delay:180 }, { n:'se_weapon_reload', delay:420 }, { n:'se_weapon_reload', delay:530 }];
/* 深淵樹海上空（UC_CROWN_XY ＝ flight 的 `UC_CROWN_SITE`，地圖格）。⚠ 那一邊被「⌖ 移城」拖了的話這裡要跟著改（兩邊互指）。 */
const arrive = [
  /* ── 祭壇平台 ── 背景：沒發光的 `uc_altar_platform`；安雅感知之後圖騰亮起＝`uc_altar_platform_glow`（bg_anim 自動播微亮循環，12-15） */
  Object.assign(beat({ bg:'uc_altar_platform', bgNoTime:true, bgm:'foreboding', auto:900 }), { stage:16, checkpoint:true }),   // 深淵樹海的曲子＝Foreboding（12-18 A.L.；原 misty）
  sor('confuse','怎麼這些裝置隔了幾千里都長得差不多？'),
  ren('lookaway','誰知道呢。考古學家認為他們是同一文明的產物。'),
  nou('scare','好詭異喔。'),
  ren('ask','那麼，安雅小姐？'),
  any('steady','是。'),
  beat({ fx:'sense', auto:4400, noSkip:true }),                           // 混沌感知動畫
  beat({ bg:'uc_altar_platform_glow', bgNoTime:true, se:'se_earthquake', shake:true, tremor:true, auto:900 }),   // 震動（圖騰亮起）；之後畫面一直微震（12-15 A.L.）
  any('surprise','！！'),
  nou('shock','怎麼了！'),
  sor('panic','不會垮掉吧？快上船！', { se:'se_chain_heavy', bgRise:true, amb:'se_lift_loop', ambSwell:4000 }),   // 鐵鍊音＋後面的樹蔓開始往下移＝平台上升（12-15 A.L.）
  beat({ se:'se_kerberos_gear', auto:1100 }),                             // 機械音
  nou('surprise','我們，在往上升？'),
  ren('command','這只是個升降梯嗎……船有綁好嗎？'),
  blank(),                                                                // （主角空白）船繩綁著，跟著呢。
  sor('confuse','這是要去哪啊……'),
  beat({ se:['se_earthquake', { n:'se_enemy_dragonroar', delay:300 }], shake:true, auto:1200 }),   // 震動，龍吟
  any('panic','又、又來了！'),
  nou('shock2','！！'),
  /* 平台戰：龍趴在平台上跟著升降梯，背景不斷下移 —— ⚠ 戰鬥卡 `uc_lift_dragon` 暫借樹寄生龍與牠的背景（佔位）。 */
  { battle:'uc_lift_dragon' },
  beat({ bg:'uc_altar_platform_glow', bgNoTime:true, se:'se_earthquake', shake:true, tremor:true, bgRise:'run', amb:'se_lift_loop', auto:1000 }),   // 轟鳴（平台還在升）。⚠ 背景要重寫：戰鬥回來時舞台是從這一幕的第一張背景（沒發光）接起來的
  nou('surprise','摔下去了！'),
  beat({ se:[{ n:'se_earthquake', vol:0.45 }, { n:'se_crash_rocks', delay:500, vol:0.4 }], auto:2400, noHold:true }),   // 龍在遠處落地：轟隆＋碎石，一次（12-19 A.L.）
  sor('angry','好好睡著啦！別再來了！'),
  any('point','出口！看得到了！'),
  /* ── 抵達，深淵樹海 ── 白光裡到站、在升降梯講完這幾句，就交給探索地圖（town.js 的 `uc_crown`，玩家自己走；
     12-20 A.L.：「不要自動推進 要讓玩家自己走」）。 */
  beat({ fadeOut:1400, fadeTone:'white', se:{ n:'se_kerberos_pop', delay:500 }, auto:1500, noHold:true }),        // 白光淡入，蓋滿升降梯（12-19 A.L.）。撞頂聲的峰值在 1.0 秒 ⇒ 正好落在下一拍開頭（到站那一下）
  beat({ bg:'uc_crown_lift', bgNoTime:true, tremor:false, ambStop:1, se:[{ n:'se_kerberos_gear', stopAfter:2200 },{ n:'se_kerberos_steam', delay:200 },{ n:'se_kerberos_open', delay:1770 }], shake:true, auto:3700, noSkip:true, hide:['RENNA','NOUVELLE','SORANA','ANYA'] }),   // 白光中到達：升降梯停下（隆隆聲收掉），底下換成樹海。到站＝推棺開棺那一套（12-19 A.L.「不是閉棺音」），時間點照 story.js 的推棺演出
  beat({ fadeIn:2000, auto:2100 }),                          // 白光退開＝樹海
  ren('surprise','這裡是……深淵樹海？'),
  nou('think','現在應該是……下午三點啊？'),
  { speaker:'SORANA', text:'感覺比洞穴裡還暗啊？', portrait:{ char:'SORANA', expr:'think', show:true } },
  any('lookup','好多樹、天空都被、遮起來了。'),
  sor('watch','不知道綠月的樹海是不是也長這樣？'),
  ren('ask','索菈娜小姐沒回綠月看過嗎？'),
  sor('stare','回綠月？妳忘了我也是帝國民嗎？'),
  ren('intense2','抱、抱歉，不是那個意思！'),
  sor('tease','沒——事啦。每次講到這個蕾娜就一驚一乍的，很好玩嘛！'),
  ren('die',''),
  nou('angry','真是的，索菈娜壞心眼！'),
];
/* ── 林間空地（玩家走到那一格才演）── */
const clearing = [
  any('point','祭壇，在那邊！'),
  Object.assign(blank(), { se:'se_weapon_reload' }),                                                                // （主角空白）喂。
  sor('back','！！'),
  Object.assign(sor('guardtalk','有人。而且不少。風裡還有……火藥味。'), { se:'se_drawknife' }),
  ren('intense','在這種地方？會是誰……'),
  sor('guardthink','不曉得，對方似乎只是在觀察我們。'),
  ren('think','……'),
  ren('whisper','那就只能假裝沒發現，繼續走了。'),
];
/* ── 祭壇 ── 感知後點亮（altar_lit，之後兩場戰鬥同一張）→ 米夏 → 出航（town.js 那一段的 `sailOut`） */
const altar = [
  sor('stare','又是這個詭異的祭壇啊。'),
  any('whisper','那些人、還跟著嗎？'),
  ren('lookaside','似乎是呢。'),
  blank(),                                                                // （主角空白）這種視線，很熟悉啊。
  nou('whisper','嗯。那是斥侯的追跡方式。'),
  ren('pause','是……軍隊？'),
  { speaker:'RENNA', text:'如果是羅賽爾王國軍的話，或許能不驚動彼此就結束吧......', portrait:{ char:'RENNA', expr:'think', show:true } },
  ren('talkserious','不論如何，安雅小姐，祭壇就麻煩妳了。'),
  any('nervous','是、是！'),
  beat({ fx:'sense', auto:4400, noSkip:true }),                           // 混沌感知
  beat({ fx:'whiteflash', bg:'uc_crown_altar_lit', bgNoTime:true, keepCast:true, se:['se_lightup', 'se_flight_heartbeat'], auto:1500, noSkip:true }),   // 祭壇亮起（與未亮那張對齊，白光裡直接換）
  sor('back',''),                                                         // 索：警戒，不拔刀
  ren('lookaway','那些人，沒有動作嗎……'),
  nou('shock','我還以為是要阻止我們。'),
  sor('confuse','老實說我一直覺得很奇怪，讓小公主點亮這些東西到底要幹嘛？'),
  nou('think','說是可以鎮壓禍魘……'),
  sor('confuse','是這樣嗎？完全沒感覺啊！'),
  ren('lookaway','……老實說，我也不確定。'),
  ren('talkserious','只是從送出第一份報告起，聖王廳就積極得可怕，簡直就像……'),
  ren('pause','早就知道安雅小姐的能力一樣。'),
  nou('surprise','欸？那為什麼科爾文副團長……'),
  ren('think','他不可能承認吧。一旦確認了謝索洛夫王女的身份，就必須把人交給帝國。'),
  any('silent',''),
  ren('talkserious','下一步會給出什麼指示，我也不敢說，'),
  ren('ask','所以，在事情變得無法回頭之前，我還是想確認一下安雅小姐的想法。'),
  nou('bigsmile','不論安雅怎麼決定，我都支持！'),
  ren('remindsmile','前提是在聖王廳的法度之內呢。'),
  blank({ bubbleFx:'note' }),
  ren('blush','那、那是……'),
  sor('tease','再裝也沒用啦，蕾娜妳的個性早就被摸透了。'),
  sor('smirk','嘴上說著這不行那不行，到最後出謀畫策的都是妳。'),
  ren('blush','……'),
  ren('blushangry','我、我的事不重要啦，重點是安雅小姐怎麼想！'),
  any('smile',''),                                                        // 安：笑
  Object.assign(any('curious','……'), { eyes:'tear' }),
  Object.assign(any('talkshy','大家……其實、我——', { amb:'se_troops' }), { eyes:'tear' }),   // Se_march（行軍聲起）
  Object.assign(sor('guard','！！'), { se:'se_drawknife' }),
  nou('shock2','什麼時候……！', { ambStop:1 }),                             // 行軍聲停
  ren('shockcalm','竟然是……紫月軍！', { bgm:'glasscradle' }),
  ren('shockcalm','難怪帝國軍一直找不到，原來藏在這裡！'),
  any('terrify','米夏！'),
  mis('frontopen','安娜？妳為什麼會在這裡？', { se:RELOADS }),             // 上膛聲此起彼落
  /* 差分：東泊有沒有遇過米夏（我的判讀，見檔頭） */
  mis('close','……伊甸古墓跟深淵樹海……', { skipIf:'ep_night_mi_done' }),
  mis('close','……薩利貝爾古城、伊甸古墓、跟深淵樹海……', { onlyIf:'ep_night_mi_done' }),
  mis('frownopen','四大遺蹟嗎？'),
  any('silent','……'),
  mis('frownopen','傻瓜！妳被那個聖王廳的女狐利用了啊！'),
  any('argue','不是的！我——'),
  mis('sideopen','看來是相信妳們的我太愚蠢了。'),
  mis('frontopen','過來吧，現在沒有時間讓妳任性了。'),
  any('desperate','……'),
  sor('guardtalk','看不出來她不願意嗎？虧你還是做哥哥的！'),
  mis('talk','正因為是哥哥，所以才看不下去。'),
  mis('frownopen','這些傢伙只是在利用她的惡夢之力，解放因果鎖而已！'),
  nou('furious','我們是為了鎮壓禍魘——'),
  mis('closeopen','愚昧。'),
  ren('coldstare','……'),
  mis('talk','你們啟動了遺蹟之後，禍魘有減少過一匹嗎？'),
  sor('guard','！！'),
  mis('sideopen','聖王廳覬覦失落在因果律中的遺蹟，可不是這一兩百年內的事。'),
  mis('frontopen','而妳的因果逆寫能力，正是他們渴望的鑰匙！'),
  any('silent','……'),
  ren('talkwork','沒錯，我確實是利用了安娜殿下。'),
  nou('shock2','！'),
  ren('talkserious','只要她還有利用價值，我就能用聖王廳的立場保護她。'),
  ren('shout','即使是……不知道要從誰的手上保護她！'),
  Object.assign(nou('happy','蕾娜小姐……'), { eyes:'tear' }),
  mis('closeopen','無恥之輩，多言無用。'),
  mis('frontgrit','拿下。'),
  { battle:'dm_misha_guards' },                                           // 護衛戰
  mis('sideopen','看來不只是裝飾啊。'),
  rtn('front','殿下，十分抱歉……'),
  mis('sideopen','退下吧，不能在這裡折損兵力。'),
  mis('draw','', { se:'se_sworddraw' }),                                  // 拔刀
  mis('drawopen','由我來當你們對手。'),
  { battle:'dm_misha', onLose:'uc_misha_lost' },                          // 米夏戰（打不贏也接下去）
  sor('determine','呃——', { label:'uc_misha_lost' }),
  nou('desperate',''),
  ren('shockopen','竟然是團長級別的怪物……'),
  ren('shockopen','而且……那把劍……'),
  blank({ se:'se_weapon_reload' }),                                       // 上膛音（主角空白）
  beat({ cg:'038_mishasting', cgNoTime:true, cgPan:'up', se:'se_slash', shake:true, auto:2600 }),   // 斬殺音＋主角被刺穿插圖
  mis(null,'這點成色還想模仿『王』……？不自量力。'),
  beat({ cg:null, auto:200 }),
  any('crying','住手！'),
  any('crying','我會……照米夏說的做……所以住手！'),
  mis('fight','……'),
  mis('drawopen','也罷。', { se:'se_swordcease' }),                       // 入鞘音
  mis('talk','走。'),
  any('determine','我會照米夏說的做，但是！'),
  any('angry','要由他們、帶我進帝都！'),
  mis('frownopen','……妳說什麼？'),
  any('argue','如果我、跟你走、你會把大家都殺掉！'),
  nou('shock','！！'),
  mis('close','……'),
  mis('sideopen','那已經不是由妳決定的事了。'),
  any('angry',''),
  rtn('front','殿下，與其由我軍護送安娜殿下到薩梅爾，不如……'),
  mis('close','……'),
  mis('closeopen','也罷。這次就依妳。'),
  mis('sideopen','但是別忘了，我仍然可以取他們性命。'),
  mis('back','我一個人就可以。'),
  blank({ se:'se_weapon_reload' }),                                       // （主角空白）上膛音
  mis('draw','', { se:'se_sworddraw' }),                                  // 米：拔劍
  any('panic','不要！'),
  nou('help','別再動了！會死的！'),
  ren('determine','……'),
  ren('askserious','米海爾殿下，若我們護送安娜殿下進入帝都，您當真能放過我們？'),
  sor('angry','喂！蕾娜！'),
  mis('sideopen','……你們的命，我沒有興趣。'),
  ren('think','……'),
  mis('sideopen','到了帝都，自會有人接應。'),
  any('sad',''),
  mis('sideopen','安娜，'),
  any('terrify',''),
  mis('sideopen','完成妳的使命。這也是為了娜塔莉。'),
  mis('back','撤收。'),
  Object.assign(any('desperate',''), { hide:['MISHA'], amb:'se_troops', ambStop:3000 }),   // 撤收（行軍聲三秒淡出）
  sor('sad','小公主……'),
  any('runworry','', { se:'se_steps' }),                                  // 安：run ＋ Se_steps
  any('worry','你、沒事了嗎？'),
  blank(),
  nou('sadnoeye','治癒術式在起作用了，沒事的。'),
  any('talk','對不起……大家、我……'),
  any('talk','我得到、薩梅爾的帝都去……'),
  ren('evaluate','……是有什麼想見的人嗎？'),
  any('silent','……'),
  nou('talk','如果只是到帝都，應該沒什麼問題吧？'),
  sor('talk','對呀！而且那個哥哥也不敢追到帝國中心吧？'),
  ren('think','……'),
  ren('talkwork','好。就回帝都。但是安雅小姐，'),
  ren('remind','有什麼其他的想法，隨時都可以告訴我們喔。'),
  any('silent','……'),
];
return { arrive, clearing, altar };
})();
export const UC_ALTAR = UC_LINES.arrive, UC_CROWN_CLEARING = UC_LINES.clearing, UC_CROWN_ALTAR = UC_LINES.altar;

# Release 1: decisions of the CEO (24 Dec 2026)

These win over every other file.

1. Results appear at the TOP LEFT (picture result_line_A). The forecast stands in the same slip.
2. Battles damage the place where they are fought: 3% of its output a day, up to 30%, healing 2 points a month.
3. Welfare: small cuts are cheap, deep cuts are expensive. He found "1 stability per point" too much as a flat rule. Start values: the first 3 points below the start cost 0.5 stability each, the next 5 points 1 each, every point beyond that 1.5 each. Points above the start: +0.4 each. The numbers are tuned in the balance check.
4. At most three investment programmes at once.
5. Sanctions hit hard: a war without a reason costs about 9% of output in the first month. Only together with the technical lead's limit for BUG-50 (mood uses real growth, at most 2 points away from the trend).
6. Beaten brigades: today's chances stay, the text says the real chance.
7. Not in release 1: computer countries using ships (BUG-38 becomes feature AI-5), stronger effects for weak actions (part of the values job, SYS-10), forecasts for every action (UI-11). In release 1 every action shows what changed at once. Forecasts only for sliders, programmes, projects, local measures and diplomats. The other smaller parts are in tech_check.md, part 2.3.
8. A war has no fixed length and no target length, neither between equals nor strong against weak. It ends because of what happens in it: brigades left, land taken, the capital or cities lost, losses, will to fight. Research on other games is running. The research is done (research_war_end.md) and he decided, see 13.
9. He wants fluid wars. Supply must stop armies from starving (BUG-25), but offensives must not become slow. The Greek test offensive held 17 hexes after 8 months instead of 61: tune it (for example roads on taken land after 14 and 40 days instead of 20 and 60).
10. He keeps playing today's version. It must not change in any way until he says so. Release 1 lives in the test version "Europe TEST" with its own save.
11. Finished packages may go to the test address without asking him each time.
12. Goal: the same strict reviewers give at least 8 out of 10. Today 4.8.

13. HOW WARS END (questions 34 and 35, decided 24 Dec 2026). It replaces today's war exhaustion and the rules BUG-27 (giving up), BUG-39 (180 quiet days) and BUG-40 in politics_war.md where they differ.
   - Every country in a war has a visible WILL TO FIGHT from 0 to 100. It starts high when it defends its home and lower when it helps a far friend.
   - It falls with brigades lost, land, cities and the capital lost, war damage and a weaker economy. It rises with battles won and land taken back.
   - Time alone does nothing. No clock, no quiet-days rule. A quiet war ends because it still costs something (men, money, damage, land held by the enemy).
   - A war ends in three ways. (a) Collapse: too many cities and too much land lost, the capital counts several times. With high will the line is about 80%, with low will about 50%. (b) Both are worn out: both sides offer peace. (c) A deal at any time: the lower their will, the more they give.
   - The same rules for the player and for computer countries. But the player is never forced to give up while he still has land or an army: with very low will his brigades fight worse and stability falls, and he decides himself.

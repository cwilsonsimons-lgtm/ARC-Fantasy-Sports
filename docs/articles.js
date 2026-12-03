// Weekly preview articles for the matchup page (week.html), keyed "<season>-w<week>".
// Hand-written from the league data; each shows only during its own week. The owner
// can edit an article on the page itself (saved to the site's database, articles/<key>);
// tools/articles-live.mjs copies those edits back here for the public site.
// Records count the weekly median game, so a team plays two games a week.
window.RECORDS_ARTICLES = {
  '2026-w13': {
    kicker: 'Week 13 preview',
    title: 'Two Spots, Six Teams, One Record on the Line',
    dek: 'Four teams are tied for fifth, two more refuse to die, and Saquon My Balls can break the league\'s single-season wins record against the team that set it.',
    byline: 'City Boys Dynasty desk',
    sections: [
      { h: null, p: [
        'Twelve weeks down, two to go, and the City Boys playoff picture has never been this crowded at the bottom or this settled at the top. Four teams have punched their tickets. The other six are fighting over two chairs, and nobody below the cut line has been mathematically eliminated.',
      ] },
      { h: 'The clinched club', p: [
        'Saquon My Balls have locked up a first-round bye. At 23-1 they are eight wins clear of third place with only four games left for anyone to make it up. They have won ten straight head-to-head games, are scoring 206.1 a week, and have averaged 225.5 over their last three.',
        'Dakyard Football (19-5) are in too, and they still have a shot at the top seed.',
        'Last year\'s champions are back. Brady Bunch (15-9) are officially in, and so are Twin Bowers (15-9). Fifth place can reach 13 wins at most, so all four are safe no matter what happens over the next two weeks. The only question left for them is seeding.',
      ] },
      { h: 'History on the line', p: [
        'Dakyard Football set the league record with 23 wins in 2025. Saquon My Balls are already sitting on 23 with two weeks to spare, and one more win breaks it. They get two cracks at it this week, the head-to-head game and the median game, and the head-to-head opponent is Dakyard Football itself.',
        'That makes the game of the week the record-holder defending its own record. Dakyard (19-5) come in averaging 193.8, with a league-best 235.8 over their last three. Saquon My Balls get a 60% win chance on averages. Beat the median and the record falls no matter how the main event goes.',
      ] },
      { h: 'The four-way tie for fifth', p: [
        '4th and Downers, Romosexual, The Zesty Boyz and the Texas Longhorns are all 9-15. For now they are ordered by points for: 4th and Downers (1,788.3), Romosexual (1,770.1), The Zesty Boyz (1,685.4) and the Texas Longhorns (1,630.7). Unless Klondike Mike or Barzal\'s Balls pull off a miracle, two of them get in and two go to the lottery.',
        'Week 13 does them no favors. 4th and Downers draw Brady Bunch (24% win chance). The Zesty Boyz draw Twin Bowers (26%). Romosexual get Barzal\'s Balls (64%), the softest draw of the four. The Longhorns get Klondike Mike (42%).',
      ] },
      { h: 'Don\'t count out the 6-18 crew', p: [
        'Klondike Mike and Barzal\'s Balls sit at 6-18, three games back with four to play. That is a long way, but it is not zero. Win out and either one can reach 10, which is more than any of the four teams at 9-15 have now.',
        'Klondike Mike is the one getting hot at the right time. A win every week since Week 9: head-to-head wins in Weeks 9, 10 and 12, and a median win in Week 11 despite running into Brady Bunch\'s 200.4. Now they get a Longhorns team that is 1-4 head-to-head over its last five, in a game that could knock one of them out.',
      ] },
      { h: 'What to watch', list: [
        'Saquon My Balls vs Dakyard Football: one win from 24 and the record, against the record-holder.',
        'Texas Longhorns vs Klondike Mike: a loser-goes-home game in everything but name.',
        'Romosexual vs Barzal\'s Balls: the best draw any of the 9-15 teams got, and Barzal\'s Balls\' last stand.',
        '4th and Downers vs Brady Bunch and The Zesty Boyz vs Twin Bowers: two bubble teams against two teams already in, and the median game matters more than ever.',
      ] },
    ],
  },
};

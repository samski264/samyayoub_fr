/**
 * Where the ball is on the screen, for what shows it besides the orb (see LiveLed): its centre in
 * client px, and how much it has left the hero for the cards, 0 to 1. GlassOrbit sets it; on a page
 * without the orb it stays home, so the buttons that show it do not bring the orb along.
 */
export const ball = { x: 0, y: 0, away: 0 };

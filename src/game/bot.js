// Autopilot: skis the ideal line. Drives the attract mode on the page and proves in the tests that
// every slope can be finished. `skill` below 1 makes it sloppy, which is what people are.

export function createBot({ skill = 1, rng = null } = {}) {
  const input = { steer: 0, tuck: false, brake: false, direct: true }
  let wobble = 0
  let goal = 0
  let next = 0
  return function drive(state) {
    const { course } = state
    const ahead = 40 + state.speed * 0.3
    if (rng && state.time > next) {
      next = state.time + rng.range(0.4, 1.1)
      goal = rng.range(-1, 1) * (1 - skill) * 260
    }
    wobble += (goal - wobble) * 0.02
    const drift = state.x + Math.sin(state.course0) * state.speed * 0.13
    let aim = course.line(state.y + ahead) + wobble
    // Cars and groomers do not care about the ideal line
    if (skill > 0.5) {
      for (const m of course.movers) {
        if (m.startT < 0 || m.done || m.kind !== 'car') continue
        const dy = m.y - state.y
        if (dy < -10 || dy > 420) continue
        const eta = dy / Math.max(120, state.speed)
        const carX = m.x + m.vx * eta
        const behind = carX - Math.sign(m.vx) * (m.hw + 46)
        if (Math.abs(aim - carX) < m.hw + 46) aim = behind
      }
    }
    input.steer = Math.max(-1, Math.min(1, (aim - drift) / 120))
    return input
  }
}

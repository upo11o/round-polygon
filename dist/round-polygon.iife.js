var roundPolygon = (function(exports) {
  "use strict"

  const round = (n) => Math.round(n * 1e10) / 1e10
  const getLength = (A, B) => round(Math.sqrt((B.x - A.x) * (B.x - A.x) + (B.y - A.y) * (B.y - A.y)))
  const PI = Math.PI, TAU = PI * 2
  const ANGLE_EPS = 1e-9
  const min = Math.min
  const max = Math.max
  const cos = Math.cos
  const sin = Math.sin
  const atan2 = Math.atan2
  const getClockDir = (angle1, angle2) => {
    const diff = angle2 - angle1
    return diff > PI && diff < TAU || diff < 0 && diff > -PI ? -1 : 1
  }
  const getAngles = (prevpoint, currpoint, nextpoint, prevlen, nextlen) => {
    const ax = prevpoint.x - currpoint.x, ay = prevpoint.y - currpoint.y, bx = nextpoint.x - currpoint.x, by = nextpoint.y - currpoint.y, prev = atan2(ay, ax), next = atan2(by, bx), raw = prevlen && nextlen ? Math.abs(atan2(ax * by - ay * bx, ax * bx + ay * by)) : NaN, main = PI - raw < ANGLE_EPS ? PI : raw < ANGLE_EPS ? 0 : raw, vel = 1 / Math.tan(main / 2), dir = getClockDir(prev, next), bis = prev + dir * main / 2
    return { prev, next, main, vel, dir, bis }
  }

  const getSegments = (points, type, opt) => points.reduce((segmented, point) => {
    const { x, y, angle: { prev, next }, arc: { x: rx, y: ry, radius }} = point, dir = point.angle.dir * -1, startangle = prev + dir * PI / 2, angle = (dir * PI + next - prev) % PI, amount = type === "LENGTH" ? Math.round(dir * angle * radius / opt) : opt, unitangle = angle / amount, vertices = []
    if (!amount || !unitangle) return segmented.concat({ x, y })
    for (let i = 0; i <= amount; i++) {
      vertices.push({
        x: rx + cos(startangle + unitangle * i) * radius,
        y: ry + sin(startangle + unitangle * i) * radius,
      })
    }
    return segmented.concat(vertices)
  }, [])

  const roundPolygon = (points, radius = 0) => {
    const len = points.length, preRoundedPoints = [], limPoints = [], zeroLimPoints = []
    points.forEach((curr, id) => {
      const prev = points[(id - 1 + len) % len], next = points[(id + 1) % len], prevlen = getLength(prev, curr), nextlen = getLength(curr, next), angle = getAngles(prev, curr, next, prevlen, nextlen)
      if (angle.main === 0) {
        angle.main = Number.EPSILON
        angle.vel = Number.MAX_SAFE_INTEGER
      }
      else if (angle.main === PI) angle.vel = 0
      const preRoundedPoint = {
        x: curr.x,
        y: curr.y,
        angle,
        offset: 0,
        arc: {
          radius,
          hit: radius,
          // limit lim to prevent offset to become bigger than prev/next length
          lim: min(nextlen / angle.vel, prevlen / angle.vel, curr.r || 0),
        },
        in: { length: prevlen, rest: prevlen },
        out: { length: nextlen, rest: nextlen },
        locked: false,
        id,
        get prev() {
          return preRoundedPoints[(id - 1 + len) % len]
        },
        get next() {
          return preRoundedPoints[(id + 1) % len]
        },
      }
      if (isNaN(angle.main)) {
        angle.main = 0
        angle.bis = angle.prev || angle.next
        zeroLimPoints.push(preRoundedPoint)
      }
      else if (typeof curr.r === "number") {
        if (curr.r === 0) zeroLimPoints.push(preRoundedPoint)
        else limPoints.push(preRoundedPoint)
      }
      else ;
      preRoundedPoints.push(preRoundedPoint)
    })
    zeroLimPoints.forEach((p) => {
      p.angle.vel = 0
      p.arc.radius = 0
      lockPoint(p)
    })
    preRoundedPoints.forEach((p) => {
      p.arc.hit = min(
        p.out.rest / (p.angle.vel + p.next.angle.vel),
        p.in.rest / (p.angle.vel + p.prev.angle.vel),
      )
    })
    let minHitPoint = getMinHit(limPoints)
    while (minHitPoint) {
      calcLimitRadius(minHitPoint)
      minHitPoint = getMinHit(limPoints)
    }
    minHitPoint = getMinHit(preRoundedPoints)
    while (minHitPoint) {
      calcCommonRadius(minHitPoint, radius)
      minHitPoint = getMinHit(preRoundedPoints)
    }
    const roundedPoints = preRoundedPoints.map((p) => {
      const bislen = p.arc.radius / sin(p.angle.main / 2)
      return {
        id: p.id,
        x: p.x,
        y: p.y,
        angle: {
          main: p.angle.main,
          prev: p.angle.prev,
          next: p.angle.next,
          bis: p.angle.bis,
          dir: p.angle.dir,
        },
        offset: p.offset,
        arc: {
          radius: p.arc.radius,
          x: p.x + (cos(p.angle.bis) * bislen || 0),
          y: p.y + (sin(p.angle.bis) * bislen || 0),
        },
        in: {
          length: p.in.length,
          x: p.x + cos(p.angle.prev) * p.offset,
          y: p.y + sin(p.angle.prev) * p.offset,
        },
        out: {
          length: p.out.length,
          x: p.x + cos(p.angle.next) * p.offset,
          y: p.y + sin(p.angle.next) * p.offset,
        },
        get prev() {
          return roundedPoints[(p.id - 1 + len) % len]
        },
        get next() {
          return roundedPoints[(p.id + 1) % len]
        },
      }
    })
    return roundedPoints
  }
  const calcLimitRadius = (curr) => {
    const { prev, next } = curr
    if (curr.angle.vel === 0) curr.arc.radius = curr.arc.lim
    else if (prev.locked && !next.locked) curr.arc.radius = min(
      max(
        (curr.out.length - next.arc.lim * next.angle.vel) / curr.angle.vel,
        curr.out.length / (curr.angle.vel + next.angle.vel),
      ),
      curr.in.rest / curr.angle.vel,
      curr.arc.lim,
    )
    else if (next.locked && !prev.locked) curr.arc.radius = min(
      max(
        (curr.in.length - prev.arc.lim * prev.angle.vel) / curr.angle.vel,
        curr.in.length / (curr.angle.vel + prev.angle.vel),
      ),
      curr.out.rest / curr.angle.vel,
      curr.arc.lim,
    )
    else if (next.locked && prev.locked) curr.arc.radius = min(
      curr.in.rest / curr.angle.vel,
      curr.out.rest / curr.angle.vel,
      curr.arc.lim,
    )
    else curr.arc.radius = min(
      max(
        (curr.in.length - prev.arc.lim * prev.angle.vel) / curr.angle.vel,
        curr.in.length / (curr.angle.vel + prev.angle.vel),
      ),
      max(
        (curr.out.length - next.arc.lim * next.angle.vel) / curr.angle.vel,
        curr.out.length / (curr.angle.vel + next.angle.vel),
      ),
      curr.arc.lim,
    )
    curr.arc.radius = max(curr.arc.radius, 0)
    lockPoint(curr)
  }
  const calcCommonRadius = (curr, radius) => {
    if (radius > curr.arc.hit) {
      const { prev, next } = curr
      if (prev.locked && !next.locked) curr.arc.radius = max(min(
        curr.in.rest / curr.angle.vel,
        curr.out.length / (curr.angle.vel + next.angle.vel),
        curr.arc.radius,
      ), 0)
      else if (next.locked && !prev.locked) curr.arc.radius = max(min(
        curr.out.rest / curr.angle.vel,
        curr.in.length / (curr.angle.vel + prev.angle.vel),
        curr.arc.radius,
      ), 0)
      else if (next.locked && prev.locked) curr.arc.radius = max(min(
        curr.in.rest / curr.angle.vel,
        curr.out.rest / curr.angle.vel,
        curr.arc.radius,
      ), 0)
      else curr.arc.radius = curr.arc.hit
    }
    lockPoint(curr)
  }
  const lockPoint = (curr) => {
    const { prev, next } = curr
    curr.offset = curr.arc.radius * curr.angle.vel
    prev.out.rest -= curr.offset
    curr.in.rest -= curr.offset
    curr.out.rest -= curr.offset
    next.in.rest -= curr.offset
    curr.locked = true
    prev.arc.hit = min(
      prev.in.length / (prev.angle.vel + prev.prev.angle.vel),
      prev.in.rest / prev.angle.vel,
      prev.out.rest / prev.angle.vel,
    )
    next.arc.hit = min(
      next.out.length / (next.angle.vel + next.next.angle.vel),
      next.out.rest / next.angle.vel,
      next.in.rest / next.angle.vel,
    )
  }
  const getMinHit = (arr) => arr.reduce(
    (min2, p) => p.locked ? min2 : !min2 ? p : p.arc.hit < min2.arc.hit ? p : min2,
    null,
  )

  exports["default"] = roundPolygon
  exports.getSegments = getSegments

  Object.defineProperty(exports, "__esModule", { value: true })

  return exports

})({})

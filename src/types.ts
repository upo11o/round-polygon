export type InitPoint = {
  x: number
  y: number
  r?: number
}


export type PreRoundedPoint = {
  id: number
  x: number
  y: number
  offset: number
  angle: {
    main: number
    prev: number
    next: number
    bis: number
    dir: number
    vel: number
  }
  in:  {
    length: number
    rest: number
  }
  out: {
    length: number
    rest: number
  }
  arc: {
    radius: number
    hit: number
    lim: number
  }
  locked: boolean
  readonly next: PreRoundedPoint
  readonly prev: PreRoundedPoint
}


export type RoundedPoint = {
  /** index of the current point */
  id: number
  /** x-coordinate of the initial point */
  x: number
  /** y-coordinate of the initial point */
  y: number
  /** length between the initial point and the start or the end of a rounding arc */
  offset: number
  /** bunch of angles related to the point */
  angle: {
    /** the angle between the previous point, the current one, and the next one */
    main: number
    /** the angle between prev-to-curr-line to x-axis */
    prev: number
    /** the angle between next-to-curr-line to x-axis */
    next: number
    /** the bisector angle to x-axis */
    bis: number
    /** whether clockwise `1` or counter-clockwise `-1` is the main angle direction (from the "prev" to the "next" angle) */
    dir: number
  }
  arc: {
    /** x-coordinate of rounding center */
    x: number
    /** y-coordinate of rounding center */
    y: number
    /** the rounding radius of the current point, it might be less then provided as an argument (caused by rounding overlapping) */
    radius: number
  }
  /** prev-to-curr-line params */
  in: {
    /** x-coordinate where the arc touches prev-to-curr-line */
    x: number
    /** y-coordinate where the arc touches prev-to-curr-line */
    y: number
    /** the length of prev-to-curr-line */
    length: number
  }
  /** next-to-curr-line params */
  out: {
    /** x-coordinate where arc touches next-to-curr-line */
    x: number
    /** y-coordinate where arc touches next-to-curr-line */
    y: number
    /** the length of next-to-curr-line */
    length: number
  }
  /** a getter, returns prev-indexed rounded point */
  readonly prev: RoundedPoint
  /** a getter, returns next-indexed rounded point */
  readonly next: RoundedPoint
}

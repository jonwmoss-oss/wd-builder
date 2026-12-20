// Q16 arithmetic used by the 2.0.5 battle engine.
const gameMath = (() => {
  const scale = 65536n;
  const maxLong = (1n << 63n) - 1n;
  const minLong = -(1n << 63n);
  const negativeExp = [
    0n, 1n, 3n, 8n, 22n, 61n, 166n, 451n, 1226n, 3334n,
    9065n, 24641n, 66982n, 182076n, 494934n, 1345372n, 3657101n, 9941033n, 27022531n,
    73454856n, 199671002n, 542762058n, 1475380240n, 4010499297n, 10901667362n,
    29633804291n, 80553031713n, 218965842333n, 595210870268n, 1617950892750n
  ];
  const wrap = (value) => BigInt.asIntN(64, value);
  const fromNumber = (value) => Number.isInteger(value)
    ? wrap(BigInt(value) * scale) : wrap(BigInt(Math.trunc(value * Number(scale))));
  const ratio = (value, divisor) => Number.isInteger(value)
    ? wrap(BigInt(value) * scale / BigInt(divisor))
    : wrap(BigInt(Math.trunc(value * Number(scale) / divisor)));
  const add = (a, b) => wrap(a + b);
  const sub = (a, b) => wrap(a - b);
  const mul = (a, b) => wrap((a * b + 32768n) >> 16n);
  const divide = (a, b) => {
    if (b === 0n) return 0n;
    const result = (a * scale) / b;
    return result > maxLong ? maxLong : result < minLong ? minLong : result;
  };
  const divideInt = (a, b) => b === 0n ? 0n : a / b;
  const floorInt = (a) => Number(BigInt.asIntN(32, a >> 16n));
  const number = (a) => Number(a) / Number(scale);
  const min = (a, b) => a < b ? a : b;
  const max = (a, b) => a > b ? a : b;

  function defensePower(exponent) {
    if (exponent === 0n) return scale;
    const input = mul(exponent, 26572n);
    let integral = input >> 16n;
    let fractional = input & 65535n;
    if (fractional >= 32768n) {
      integral += 1n;
      fractional -= scale;
    }
    if (integral < -30n) return 0n;
    if (integral > 0n) throw new RangeError('Defense exponent must not be positive.');
    const square = fractional * fractional;
    const polynomial = scale + fractional + ((square / 2n) >> 16n) +
      ((square * fractional / 6n) >> 32n) + ((square * square / 24n) >> 48n);
    if (integral === 0n) return polynomial;
    const integralExp = negativeExp[Number(integral + 30n)];
    return (polynomial * integralExp + (1n << 41n)) >> 42n;
  }

  function defenseFactor(attack, defense) {
    if (attack === 0) return 0n;
    const attackFixed = fromNumber(attack);
    const defenseFixed = fromNumber(defense);
    if (defense <= attack) return divide(attackFixed, add(attackFixed, defenseFixed));
    const exponent = wrap(-2n * sub(divide(defenseFixed, attackFixed), scale));
    return sub(scale, sub(ratio(6, 10), mul(ratio(1, 10), defensePower(exponent))));
  }

  return { scale, fromNumber, ratio, add, sub, mul, divide, divideInt, floorInt, number, min, max,
    defensePower, defenseFactor };
})();

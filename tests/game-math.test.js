function assertEqual(actual, expected, message) {
  if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`);
}

assertEqual(gameMath.mul(gameMath.ratio(1, 100), gameMath.fromNumber(100)), 65500n,
  'Multiplication uses the quantized percentage');
assertEqual(gameMath.divide(gameMath.fromNumber(1), gameMath.fromNumber(3)), 21845n,
  'Division truncates');
assertEqual(gameMath.divide(gameMath.fromNumber(1), 0n), 0n, 'Division by zero follows game math');
assertEqual(gameMath.floorInt(gameMath.mul(gameMath.fromNumber(100),
  gameMath.add(gameMath.scale, gameMath.ratio(1, 100)))), 100, 'Attack floors after multiplication');

[
  [0, 65536n], [-1, 43694n], [-2, 29127n], [-3, 19418n],
  [-10, 1137n], [-0.5, 53508n]
].forEach(([exponent, expected]) => {
  assertEqual(gameMath.defensePower(gameMath.fromNumber(exponent)), expected, `Power ${exponent}`);
});
assertEqual(gameMath.defenseFactor(100, 100), 32768n, 'Equal attack and defense');
assertEqual(gameMath.defenseFactor(100, 200), 29127n, 'High-defense branch');
print('Game math tests passed');

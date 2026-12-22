// The 2CV's driver greets the kiosco as he drives by, and the shopkeeper waves
// back. The car writes this every frame and the shopkeeper reads it.
export const greeting = {
  /** the shopkeeper's hand is up */
  reply: false,
  /** where the car is along the street (world x), or null when it isn't there */
  carX: null as number | null,
};

export const DISTRIBUTIONS = [
  { id: "recepcion", name: "Recepción" },
  { id: "principal", name: "Espacio principal" },
  { id: "dulces", name: "Espacio de dulces" },
  { id: "photobooth", name: "Photobooth" },
] as const;

export type DistributionId = (typeof DISTRIBUTIONS)[number]["id"];
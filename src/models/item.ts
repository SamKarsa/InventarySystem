export type ItemType = "retornable" | "consumible";

export type ItemStatus = "disponible" | "reparacion" | "perdido" | "dañado";

export interface Item {
    id: string;
    name: string;
    type: ItemType;
    status: ItemStatus;
    unitPrice: number;
    notes?: string;
    categoryId?: string;
}

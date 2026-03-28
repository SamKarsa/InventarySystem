export type ItemType = "retornable" | "consumible";

export type ItemStatus = "disponible" | "no_disponible";

export interface Item {
    id: string;
    name: string;
    type: ItemType;
    status: ItemStatus;
    stock: number;
    unitPrice: number;
    notes?: string;
    categoryId?: string;
}

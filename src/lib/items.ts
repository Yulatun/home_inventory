/** An item as the lists and the edit form show it. */
export type ItemRow = {
  id: string;
  name: string;
  quantity: number;
  photo_url: string | null;
  locations: { name: string } | null;
  categories: { name: string } | null;
};

/** The `select` that fills an ItemRow. */
export const ITEM_COLUMNS = "id, name, quantity, photo_url, locations(name), categories(name)";

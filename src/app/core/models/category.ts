import { OrderedNamed } from '../utils/string-names';

export interface Category extends OrderedNamed {
  id: string;
  name: string;
  backgroundColor?: string | null;
  borderColor?: string | null;
  backgroundColorEnabled?: boolean;
  borderColorEnabled?: boolean;
}

export interface CategoryOrderItem {
  id: string | null;
  name: string;
  order: number;
  backgroundColor: string | null;
  borderColor: string | null;
  backgroundColorEnabled: boolean;
  borderColorEnabled: boolean;
}

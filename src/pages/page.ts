import type { IconName } from '../ui/icons';

export type Cleanup = () => void;

export interface Page {
  path: string;
  nav: string;
  icon: IconName;
  group: 'Start' | 'APIs' | 'Setup';
  mount(root: HTMLElement): Promise<Cleanup | void>;
}

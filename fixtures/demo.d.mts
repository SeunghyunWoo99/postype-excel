export interface DemoSpec {
  id: number;
  title: string;
  prev?: number;
  next?: number;
  price?: number;
  purchased?: boolean;
  lock?: 'login' | 'purchase';
  body: string[];
}
export const DEMO_POSTS: Record<number, DemoSpec>;
export function renderDemoPost(id: number): string | null;
export function renderDemoHome(): string;

export interface Page {
  slug: string;
  title: string;
  body: string;
  updatedAt: string;
}

export interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverUrl: string | null;
  published: boolean;
  publishedAt: string | null;
}

export interface Subscriber {
  email: string;
  subscribedAt: string;
}

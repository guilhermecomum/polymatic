import type { Generated, ColumnType } from "kysely";

export interface User {
  id: string;
  email: string;
  name: string;
  password: string;
  is_admin: Generated<boolean>;
  is_cartographer: Generated<boolean>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface ChannelData {
  pulses: number;
  steps: number;
  offset: number;
  customPattern?: string;
  sample: string;
  volume?: number;
  muted?: boolean;
}

// Formato v1 (string binária), ainda presente em links e linhas antigas do banco
export interface LegacyChannelData {
  pattern: string;
  sample: string;
}

export interface Composition {
  id: string;
  slug: string;
  title: string | null;
  user_id: string | null;
  folder_id: string | null;
  bpm: Generated<number>;
  channels: ColumnType<ChannelData[], string, string>;
  is_public: Generated<boolean>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface Folder {
  id: string;
  name: string;
  user_id: string;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface MapEntry {
  id: string;
  name: string;
  country: string;
  pattern: string;
  description: string | null;
  youtube_url: string | null;
  latitude: number;
  longitude: number;
  bpm: Generated<number>;
  sample: Generated<string>;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface MapRoute {
  id: string;
  name: string;
  description: string | null;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface MapRouteEntry {
  route_id: string;
  entry_id: string;
  position: number;
}

export interface Blog {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  user_id: string | null;
  is_official: Generated<boolean>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface BlogPost {
  id: string;
  blog_id: string;
  author_id: string | null;
  slug: string;
  title: string;
  subtitle: string | null;
  content: string;
  published: Generated<boolean>;
  published_at: Date | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface Database {
  users: User;
  compositions: Composition;
  folders: Folder;
  map_entries: MapEntry;
  map_routes: MapRoute;
  map_route_entries: MapRouteEntry;
  blogs: Blog;
  blog_posts: BlogPost;
}

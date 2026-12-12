// Normalized (camelCase) shapes used everywhere in the frontend.
// The API returns snake_case rows; lib/normalize.ts converts them.

export interface Profile {
  id?: string;
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  bio: string;
  avatar: string;
  resumeUrl: string;
}

export interface SocialLink {
  id: string;
  platform: string;
  url: string;
  icon: string;
  displayOrder: number;
}

export interface Skill {
  id: string;
  name: string;
  level: number;
  category: string;
  displayOrder: number;
}

export interface Experience {
  id: string;
  company: string;
  position: string;
  startDate: string;
  endDate: string;
  description: string;
  achievements: string[];
  displayOrder: number;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  image: string;
  technologies: string[];
  liveUrl: string;
  githubUrl: string;
  featured: boolean;
  displayOrder: number;
}

export interface Service {
  id: string;
  title: string;
  description: string;
  icon: string;
  displayOrder: number;
}

export interface Stat {
  id: string;
  value: string;
  label: string;
  displayOrder: number;
}

// An uploaded file (avatar or CV). `url` is absolute and ready for <img src> / <a href>.
export interface AssetMeta {
  id: string;
  name: string;
  url: string;
  size: number;
  mimeType: string;
  uploadedAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  replied: boolean;
}

export interface PortfolioData {
  profile: Profile;
  socialLinks: SocialLink[];
  skills: Skill[];
  experiences: Experience[];
  projects: Project[];
  services: Service[];
  stats: Stat[];
  avatar: AssetMeta | null;
  cv: AssetMeta | null;
}

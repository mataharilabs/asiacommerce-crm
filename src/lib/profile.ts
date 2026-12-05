import type { User } from '@/db/schema';

export type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  teamId: string | null;
};

export function toProfile(user: User): Profile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    teamId: user.teamId ?? null,
  };
}

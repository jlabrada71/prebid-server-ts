import { validate as uuidValidate, v4 as uuidV4 } from 'uuid';

export function generateUUID(): string {
  return uuidV4();
}

export function isValidUUID(id: string): boolean {
  return uuidValidate(id);
}

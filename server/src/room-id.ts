// Keep in sync with client/src/model/ids.ts.
export const ROOM_ID_PATTERN = /^[a-z0-9-]{4,64}$/;

export const isValidRoomId = (name: string): boolean => ROOM_ID_PATTERN.test(name);

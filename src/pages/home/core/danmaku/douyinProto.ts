import {
  ProtobufWriter,
  bytesField,
  bytesFields,
  decodeFields,
  intField,
  stringField,
} from '../common/protobuf';
import md5 from 'md5';

export interface DouyinEnvelope {
  logId: bigint;
  payload: Uint8Array;
}

export interface DouyinResponse {
  internalExt: string;
  needAck: boolean;
  messages: Array<{ method: string; payload: Uint8Array }>;
}

export function getDouyinMsStub(roomId: string, uniqueId: string): string {
  const params: Array<[string, string | number]> = [
    ['live_id', '1'],
    ['aid', '6383'],
    ['version_code', 180800],
    ['webcast_sdk_version', '1.3.0'],
    ['room_id', roomId],
    ['sub_room_id', ''],
    ['sub_channel_id', ''],
    ['did_rule', '3'],
    ['user_unique_id', uniqueId],
    ['device_platform', 'web'],
    ['device_type', ''],
    ['ac', ''],
    ['identity', 'audience'],
  ];
  return md5(params.map(([key, value]) => `${key}=${value}`).join(','));
}

export function encodePushFrame(
  payloadType: 'hb' | 'ack',
  logId = 0n,
  payload: Uint8Array<ArrayBufferLike> = new Uint8Array(),
) {
  const writer = new ProtobufWriter();
  writer.writeInt(2, logId);
  writer.writeString(7, payloadType);
  writer.writeBytes(8, payload);
  return writer.toUint8Array();
}

export function decodePushFrame(data: Uint8Array): DouyinEnvelope {
  const fields = decodeFields(data);
  return {
    logId: intField(fields, 2),
    payload: bytesField(fields, 8) || new Uint8Array(),
  };
}

export function decodeResponse(data: Uint8Array): DouyinResponse {
  const fields = decodeFields(data);
  return {
    internalExt: stringField(fields, 5),
    needAck: intField(fields, 9) !== 0n,
    messages: bytesFields(fields, 1).map((message) => {
      const messageFields = decodeFields(message);
      return {
        method: stringField(messageFields, 1),
        payload: bytesField(messageFields, 2) || new Uint8Array(),
      };
    }),
  };
}

export function decodeChatMessage(data: Uint8Array) {
  const fields = decodeFields(data);
  const user = bytesField(fields, 2);
  return {
    userName: user ? stringField(decodeFields(user), 3) : '',
    content: stringField(fields, 3),
  };
}

export function decodeRoomUserSeqMessage(data: Uint8Array) {
  return Number(intField(decodeFields(data), 7));
}

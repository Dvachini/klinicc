import * as Minio from 'minio';

const bucket = process.env.MINIO_BUCKET || 'klini-images';
const client = new Minio.Client({
  endPoint: process.env.MINIO_ENDPOINT || 'minio',
  port: Number(process.env.MINIO_PORT || 9000),
  useSSL: process.env.MINIO_USE_SSL === 'true',
  accessKey: process.env.MINIO_ROOT_USER,
  secretKey: process.env.MINIO_ROOT_PASSWORD,
});

export const ensureBucket = async () => {
  if (!await client.bucketExists(bucket)) await client.makeBucket(bucket);
};

export const putImage = (key, buffer, contentType) => client.putObject(bucket, key, buffer, buffer.length, { 'Content-Type': contentType });
export const getImage = (key) => client.getObject(bucket, key);
export const removeImage = (key) => client.removeObject(bucket, key);

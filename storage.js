import { DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const bucket = process.env.GARAGE_BUCKET || 'klini-images';
const client = new S3Client({
  endpoint: process.env.GARAGE_ENDPOINT || 'http://garage:3900',
  region: process.env.GARAGE_REGION || 'garage',
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.GARAGE_ACCESS_KEY,
    secretAccessKey: process.env.GARAGE_SECRET_KEY,
  },
});

export const ensureBucket = () => client.send(new HeadBucketCommand({ Bucket: bucket }));

export const putImage = (key, buffer, contentType) => client.send(new PutObjectCommand({
  Bucket: bucket,
  Key: key,
  Body: buffer,
  ContentLength: buffer.length,
  ContentType: contentType,
}));

export const getImage = async (key) => {
  const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  return response.Body;
};

export const removeImage = (key) => client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
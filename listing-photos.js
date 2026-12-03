export function listingPhotos(upload, remove, decodePhoto, fail) {
 const removePhotos = async item => {
  const ids = item?.photoIds || (item?.cloudinary_id ? [item.cloudinary_id] : []);
  await Promise.all(ids.map(remove));
 };
 const uploadPhotos = async body => {
  const photos = body.photos ?? (body.photo ? [body.photo] : []);
  if (!Array.isArray(photos) || photos.length > 20) fail('Choose up to 20 photos.');
  const decoded = photos.map(decodePhoto);
  const uploaded = [];
  try {
   for (const bytes of decoded) uploaded.push(await upload(bytes));
  } catch (error) {
   await removePhotos({photoIds: uploaded.map(photo => photo.cloudinary_id)});
   throw error;
  }
  if (!uploaded.length) return null;
  return {image: uploaded[0].image, images: uploaded.map(photo => photo.image),
   cloudinary_id: uploaded[0].cloudinary_id, photoIds: uploaded.map(photo => photo.cloudinary_id)};
 };
 return {uploadPhotos, removePhotos};
}

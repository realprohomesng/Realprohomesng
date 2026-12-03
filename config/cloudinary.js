import {v2 as cloudinary} from 'cloudinary';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const watermarkId='realprohomesng/watermarks/company-white-v2';
let watermarkUpload;

export function configureCloudinary(){
 const {CLOUDINARY_CLOUD_NAME:cloud_name,CLOUDINARY_API_KEY:api_key,CLOUDINARY_API_SECRET:api_secret}=process.env;
 if(!cloud_name||!api_key||!api_secret)return false;
 cloudinary.config({cloud_name,api_key,api_secret,secure:true});
 return true;
}
export async function uploadPhoto(bytes){
 if(!configureCloudinary())throw Object.assign(new Error('Configure Cloudinary credentials in .env before uploading photos.'),{status:503});
 watermarkUpload??=cloudinary.uploader.upload(
  fileURLToPath(new URL('../public/Images/realpro-watermark.png',import.meta.url)),
  {resource_type:'image',public_id:watermarkId,overwrite:false}
 ).catch(error=>{
  watermarkUpload=null;
  console.warn('Cloudinary watermark setup failed', Number(error?.http_code)||'unknown status');
  return null;
 });
 const watermark=await watermarkUpload;
 const result=await new Promise((resolve,reject)=>{
  const stream=cloudinary.uploader.upload_stream({resource_type:'image',public_id:'realprohomesng/properties/'+randomUUID(),overwrite:false,allowed_formats:['jpg','jpeg','png','webp']},(error,value)=>error?reject(error):resolve(value));
  stream.end(bytes);
 }).catch(error=>{
  const code=Number(error?.http_code)||0;
  console.warn('Cloudinary listing photo upload failed',code||'unknown status');
  const message=code===401||code===403?'Photo storage rejected its credentials or permissions. Contact the website administrator.':code===400||code===415?'Photo storage rejected this image. Try another JPG, PNG or WebP file.':'Photo storage is temporarily unavailable. Try again shortly.';
  throw Object.assign(new Error(message),{status:502,publicMessage:message});
 });
 const link=new URL(result.secure_url);
 if(link.protocol!=='https:')throw Error('Invalid image delivery URL');
 const image=watermark?cloudinary.url(result.public_id,{
  secure:true,version:result.version,format:result.format,
  transformation:[
   {overlay:watermarkId.replaceAll('/',':'),width:0.28,flags:'relative',crop:'scale',opacity:62},
   {flags:'layer_apply',gravity:'center'}
  ]
 }):link.href;
 return {image,cloudinary_id:result.public_id};
}
export async function removePhoto(id){
 if(typeof id!=='string'||!id.startsWith('realprohomesng/properties/'))return;
 if(!configureCloudinary())return;
 try{await cloudinary.uploader.destroy(id,{resource_type:'image',invalidate:true})}catch{console.warn('A property photo could not be removed from Cloudinary. Review the Cloudinary media library.')}
}

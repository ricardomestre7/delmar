import 'server-only';
export type CrmContact={externalId:string;name:string;email?:string;phone?:string;marketingConsent:boolean;consentRecordedAt?:string};
export interface CrmConnector{
 upsertContact(contact:CrmContact):Promise<{externalId:string}>;
}
export function marketingEligible(contact:CrmContact):boolean{
 return contact.marketingConsent===true&&typeof contact.consentRecordedAt==='string'&&Number.isFinite(Date.parse(contact.consentRecordedAt))&&Date.parse(contact.consentRecordedAt)<=Date.now()&&Boolean(contact.email||contact.phone);
}
export const CRM_TAGS={customer:'minha-rede-cliente',member:'minha-rede-comunidade',marketing:'minha-rede-marketing-autorizado'} as const;

export type ModuleStatus='integrated'|'planned';
export const optionalModules=[
 {id:'highlevel-crm',name:'HighLevel CRM',description:'Relacionamento com clientes',status:'planned'},
 {id:'digital-media',name:'Digital Media',description:'Redes sociais e campanhas',status:'planned'},
 {id:'retail-connect',name:'Retail Connect',description:'Integração de fornecedores',status:'integrated'},
 {id:'community',name:'Minha Comunidade',description:'Comunicação com membros',status:'integrated'},
 {id:'loyalty',name:'Loyalty Intelligence',description:'Fidelização e benefícios',status:'planned'},
 {id:'business-intelligence',name:'Business Intelligence',description:'Indicadores comerciais',status:'planned'},
 {id:'ai-intelligence',name:'AI Intelligence',description:'Assistência comercial inteligente',status:'planned'}
] as const satisfies readonly {id:string;name:string;description:string;status:ModuleStatus}[];

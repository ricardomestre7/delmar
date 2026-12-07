import {optionalModules} from './module-registry';
export const marketplacePricing=optionalModules.map(module=>({
 ...module,
 currency:'EUR' as const,
 interval:'month' as const,
 amountMinor:999,
 purchasable:false
}));

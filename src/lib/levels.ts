export type LevelId = 'contributor' | 'experienced' | 'elite'
/** Experimental XP thresholds for the prototype; server-side validation will be added with backend. */
export const LEVEL_RULES = { experienced: { minXP: 500 }, elite: { minXP: 1500 } } as const
export const LEVEL_LABELS: Record<LevelId,string> = { contributor:'مشارك', experienced:'محنّك', elite:'محنّك النخبة' }
export function getLevel(xp:number):LevelId { if(xp>=LEVEL_RULES.elite.minXP)return 'elite'; if(xp>=LEVEL_RULES.experienced.minXP)return 'experienced'; return 'contributor' }
export function getNextLevel(xp:number):{level:LevelId;remaining:number}|null { const current=getLevel(xp); if(current==='elite')return null; if(current==='contributor')return {level:'experienced',remaining:LEVEL_RULES.experienced.minXP-xp}; return {level:'elite',remaining:LEVEL_RULES.elite.minXP-xp} }

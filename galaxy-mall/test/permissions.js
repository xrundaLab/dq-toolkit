import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeGrant,allows,grantAction,permissionCatalog} from '../permissions.js'

test('multi-action own scope permits a workflow and creating new drafts',()=>{
 const grant=normalizeGrant({scopes:[{module:'cinema',actions:['read','create','edit','publish'],range:'own'}]},41)
 assert.equal(grant.scopes.length,1)
 assert.equal(grant.risk,'cautious')
 assert.equal(allows(grant,'cinema','upload',{creating:true}),false)
 assert.equal(allows(grant,'cinema','create',{creating:true}),true)
 assert.equal(allows(grant,'cinema','edit',{id:'existing',owner:41}),true)
 assert.equal(allows(grant,'cinema','publish',{id:'existing',owner:41}),true)
 assert.equal(allows(grant,'cinema','edit',{id:'other',owner:42}),false)
})

test('selected objects are exact, revoked scopes fail, dangerous delegation is denied',()=>{
 const grant=normalizeGrant({scopes:[{module:'projects',actions:['edit'],range:'selected',ids:[7]}]},41)
 assert.equal(allows(grant,'projects','edit',{id:7,owner:41}),true)
 assert.equal(allows(grant,'projects','edit',{id:8,owner:41}),false)
 grant.revokedAt=Date.now()
 assert.equal(allows(grant,'projects','edit',{id:7,owner:41}),false)
 assert.throws(()=>normalizeGrant({scopes:[{module:'projects',actions:['manage'],range:'own'}]},41),{status:403})
 assert.throws(()=>normalizeGrant({maxCoins:100000.5,scopes:[{module:'economy',actions:['support'],range:'own'}]},41),{status:400})
})

test('permission tree contains only implemented module actions and maps server operations explicitly',()=>{
 const tree=Object.fromEntries(permissionCatalog.tree.map(m=>[m.id,new Set(m.actions.map(a=>a.id))]))
 assert(tree.projects.has('publish'));assert(!tree.projects.has('upload'));assert(!tree.projects.has('withdraw'))
 assert(tree.media.has('upload'));assert(!tree.cinema.has('upload'))
 assert(tree.feedback.has('submit'));assert(tree.feedback.has('read'))
 assert.deepEqual(grantAction({op:'cinemaView'}),{module:'cinema',action:'view'})
 assert.deepEqual(grantAction({op:'cancel'}),{module:'ads',action:'cancel'})
 assert.deepEqual(grantAction({op:'feedbackSubmit'}),{module:'feedback',action:'submit'})
 assert.equal(grantAction({op:'feedback'}),null)
 assert.equal(grantAction({op:'invite'}),null)
 assert.throws(()=>normalizeGrant({scopes:[{module:'projects',actions:['upload']}]},1),{status:400})
 assert.throws(()=>normalizeGrant({scopes:[{module:'feedback',actions:['upload']}]},1),{status:400})
})

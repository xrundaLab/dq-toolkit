import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeGrant,allows} from '../permissions.js'

test('multi-action own scope permits a workflow and creating new drafts',()=>{
 const grant=normalizeGrant({scopes:[{module:'cinema',actions:['read','create','edit','upload','publish'],range:'own'}]},41)
 assert.equal(grant.scopes.length,1)
 assert.equal(grant.risk,'cautious')
 assert.equal(allows(grant,'cinema','upload',{creating:true}),true)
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

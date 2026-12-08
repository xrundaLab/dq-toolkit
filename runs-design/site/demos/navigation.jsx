import React from 'react';
import { Breadcrumb, Tabs } from 'antd';

export function Navigation() {
  return <>
    <Breadcrumb items={[{ title: '工作台' }, { title: '稿件' }, { title: '审核详情' }]} />
    <Tabs items={[
      { key: 'draft', label: '稿件正文', children: '家庭 AI 学习指南 · 送审版本 v3' },
      { key: 'history', label: '审核记录', children: '09:30 · 编辑主动提交送审' },
      { key: 'locked', label: '权限设置', disabled: true },
    ]} />
  </>;
}

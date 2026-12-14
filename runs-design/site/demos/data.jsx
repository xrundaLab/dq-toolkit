import React from 'react';
import { Card, Descriptions, Table, Tag } from 'antd';

export const drafts = [
  { id: 'D-024', title: '家庭 AI 学习指南', state: '副主编审核', version: 'v3' },
  { id: 'D-025', title: '亲子对话练习', state: '退回修改', version: 'v1' },
];

export const columns = [
  { title: '稿件', dataIndex: 'title' },
  { title: '版本', dataIndex: 'version' },
  { title: '状态', dataIndex: 'state', render: value => <Tag color={value === '退回修改' ? 'warning' : 'processing'}>{value}</Tag> },
];

export function DraftTable() {
  return <Table rowKey="id" size="small" columns={columns} dataSource={drafts}
    scroll={{ x: 380 }} pagination={{ pageSize: 1, showSizeChanger: false }} />;
}

export function DraftDetails() {
  const draft = drafts[0];
  return <Card title={draft.title} size="small">
    <Descriptions size="small" column={1} items={[
      { key: 'id', label: '稿件编号', children: draft.id },
      { key: 'version', label: '送审版本', children: draft.version },
      { key: 'review', label: '审核状态', children: draft.state },
    ]} />
  </Card>;
}

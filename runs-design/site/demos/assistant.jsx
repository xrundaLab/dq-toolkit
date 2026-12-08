import React, { useState } from 'react';
import { Space } from 'antd';
import { Actions, Attachments, Bubble, Conversations, Prompts, Sender, Welcome } from '@ant-design/x';

const prompts = [{ key: 'plan', label: '提炼 3 个可视化要点' }, { key: 'edit', label: '检查标题和引用' }];

export function Assistant() {
  const [attachments, setAttachments] = useState([{ uid: 'sample', name: '稿件引用清单.txt', status: 'done', size: 1024 }]);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState([
    { key: 'intro', role: 'assistant', content: '我可以根据当前稿件提炼要点，并指出需人工复核的引用。' },
  ]);
  return <Space orientation="vertical" style={{ width: '100%' }}>
    <Welcome title="家友创作助手" description="当前稿件 D-024 · v3 · 模拟上下文" />
    <Conversations items={[{ key: 'current', label: '家庭 AI 学习指南' }]} activeKey="current" />
    <Prompts items={prompts} wrap onItemClick={({ data }) => setDraft(data.label)} />
    <Bubble.List items={messages} role={{ assistant: { placement: 'start' }, user: { placement: 'end' } }} />
    <Actions items={[{ key: 'review', label: '修改建议', onItemClick: () => setDraft('请检查需要人工复核的引用') }]} />
    <Attachments items={attachments} beforeUpload={() => false}
      onChange={({ fileList }) => setAttachments(fileList)} />
    <Sender value={draft} onChange={setDraft} placeholder="输入修改意图"
      onSubmit={value => {
        if (!value.trim()) return;
        setMessages([...messages,
          { key: messages.length, role: 'user', content: value },
          { key: messages.length + 1, role: 'assistant', content: '演示反馈：可以先核对引文，再选择需要修改的段落。' },
        ]);
        setDraft('');
      }} />
  </Space>;
}

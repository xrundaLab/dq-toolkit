import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Descriptions, Progress, Space, Steps, Tag } from 'antd';
import { FileCard, ThoughtChain } from '@ant-design/x';

export function Generation() {
  const [phase, setPhase] = useState('partial');
  const [preview, setPreview] = useState(false);
  const [saved, setSaved] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const complete = phase === 'complete';
  const running = phase === 'running';
  return <Space orientation="vertical" style={{ width: '100%' }}>
    <Steps size="small" current={complete ? 2 : 1} items={[
      { title: '确认输入' }, { title: '生成页面' }, { title: '人工质检' },
    ]} />
    <Descriptions size="small" column={1} items={[
      { key: 'issue', label: '输入', children: '家友情报 · 期数 024 · 6 页长图 · v1' },
      { key: 'state', label: '成果状态', children: <Tag>{saved ? '已采纳示例' : '待人工采纳'}</Tag> },
    ]} />
    <Progress percent={complete ? 100 : 83} format={() => complete ? '6/6' : '5/6'} />
    <ThoughtChain items={[
      { key: 'inputs', title: '输入结构检查完成', status: 'success' },
      { key: 'pages', title: complete ? '第 3 页已补齐' : running ? '正在重试第 3 页' : '第 3 页素材未就绪', status: complete ? 'success' : running ? 'loading' : 'error' },
    ]} />
    {phase === 'cancelled' && <Alert type="info" title="已停止重试，原有 5 页继续保留" />}
    <FileCard type="file" name="第 1 页 · 头条预览.png" byte={12288} />
    <Space wrap>
      <Button onClick={() => setPreview(value => !value)} aria-expanded={preview}>预览成果</Button>
      {!complete && <Button loading={running} onClick={() => {
        setPhase('running');
        timer.current = setTimeout(() => setPhase('complete'), 750);
      }}>仅重试第 3 页</Button>}
      {running && <Button onClick={() => { clearTimeout(timer.current); setPhase('cancelled'); }}>停止重试</Button>}
      <Button type="primary" disabled={!complete || !preview || saved} onClick={() => setSaved(true)}>质检后采纳示例</Button>
    </Space>
    {preview && <Card size="small" title="第 1 页 · 头条预览">
      <h3>AI 进入家庭作业后，如何保留孩子的思考过程？</h3>
      <p>质检检查头条层级、边距、文字裁切及素材来源。</p>
    </Card>}
  </Space>;
}

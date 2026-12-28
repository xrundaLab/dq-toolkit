const params = new URL(location.href).searchParams
const code = params.get('code') || ''
const request = async (path, body) => {
  const response = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error || '请求失败')
  return data
}

async function loadRequest() {
  try {
    const data = await request('device/info', { user_code: code })
    document.querySelector('#account').textContent = data.user.name + '（账号 #' + data.user.id + '）'
    document.querySelector('#service').textContent = data.service
    document.querySelector('#harness').textContent = data.harness
    document.querySelector('#scopes').textContent = data.scopes.map(scope =>
      scope.module + ': ' + scope.actions.join('、') + '（' + (scope.range === 'own' ? '本人范围' : '指定对象') + '）'
    ).join('；') + (data.maxCoins === null ? '' : '；累计额度 ' + data.maxCoins + ' 银河币')
    document.querySelector('#expires').textContent = '请求截止 ' + new Date(data.expires).toLocaleString() +
      '；凭证有效至 ' + new Date(data.credentialExpires).toLocaleString()
    document.querySelector('#approval').hidden = false
    document.querySelector('#login').hidden = true
  } catch (error) {
    if (error.message.includes('登录')) {
      document.querySelector('#login').hidden = false
      document.querySelector('#approval').hidden = true
    } else {
      document.querySelector('#error').textContent = error.message
    }
  }
}

document.querySelector('#signin').addEventListener('click', async () => {
  try {
    await request('login', {
      email: document.querySelector('#email').value,
      password: document.querySelector('#password').value
    })
    document.querySelector('#password').value = ''
    await loadRequest()
  } catch (error) {
    document.querySelector('#error').textContent = error.message
  }
})

document.querySelector('#approve').addEventListener('click', async () => {
  try {
    await request('device/approve', { user_code: code, confirm: true })
    document.querySelector('#approval').hidden = true
    document.querySelector('#message').textContent =
      '已提交确认，等待宿主完成凭证交换、系统存储验证与连接检查。此页面不会显示连接成功；请以宿主的验证结果为准。'
  } catch (error) {
    document.querySelector('#error').textContent = error.message
  }
})

document.querySelector('#deny').addEventListener('click', async () => {
  try {
    await request('device/deny', { user_code: code })
    document.querySelector('#approval').hidden = true
    document.querySelector('#message').textContent = '已拒绝此次连接请求。'
  } catch (error) {
    document.querySelector('#error').textContent = error.message
  }
})

loadRequest()

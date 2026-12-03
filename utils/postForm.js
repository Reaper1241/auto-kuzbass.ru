import axios from 'axios'
import { useAppStore } from '/stores/AppStore.js'
import { apiFormNew, apiFormNew2, apiFormUsed, blackList } from "@/constants/";
import { useNuxtApp } from '#imports'
axios.defaults.withCredentials = true
// const carEcommerce = computed(() => {
//   return {
//     brand: props.car?.url_brand || null,
//     name: props.car?.model || null,
//     category: 'Новый авто',
//     id: props.car?.id || null,
//     price: props.car?.sale ? (props.car.price - props.car.sale) : props.car?.price || 0,
//     discount: props.car?.sale || 0,
//     quantity: 1,
//     variant: props.car?.color || null
//   };
// });
export default function postForm(data, appType, car, category) {
  const appStore = useAppStore()

  const ip = useCookie('ip')
  ip.value = appStore.ip

  const domain = useCookie('domain')
  domain.value = window.location.hostname

  const formData = Object.keys(data).reduce((acc, key) => {
    if (key === 'name' || key === 'phone' || key === 'app') {
      acc[key] = data[key];
    } else {
      acc.comment[key] = data[key];
    }
    return acc;
  }, { comment: {} });

  let clearPhone = formData.phone.replaceAll(' ', '').replaceAll('+', '').replaceAll('(', '').replaceAll(')', '').replaceAll('-', '');

  let comment = ref('');

  if (formData.comment?.credit) {
    comment.value = `Первоначальный взнос: ${formData.comment.credit.RangePercent} %. Срок: ${formData.comment.credit.RangeTime == 0 ? '6 мес' : `${formData.comment.credit.RangeTime} лет`}`
  } else {
    comment.value = Object.values(formData.comment).some(value => value)
      ? Object.keys(formData.comment)
        .filter(key => formData.comment[key])
        .map(key => `${formData.comment[key]}`)
        .join(', ')
      : '';
  }

  console.log({
    category: category,
    car: car,
    appType: appType,
    formData: formData,
    comment: comment.value
  })

  appStore.formLoading = true

  if (blackList.some(blackListed => clearPhone.startsWith(blackListed)) || formData.app?.length > 0) {
    navigateTo('/thank');
    appStore.formLoading = false
  } else {
    // Проверяем, был ли уже сегодня заявка с этого IP
    const today = new Date().toISOString().split('T')[0];
    const ipKey = `submission_${appStore.ip}_${today}`;
    
    const submissionCount = parseInt(localStorage.getItem(ipKey) || '0');
    const hasSubmittedToday = submissionCount > 0;
    
    if (hasSubmittedToday) {
      const newCount = submissionCount + 1;
      localStorage.setItem(ipKey, newCount.toString());
      
      // Определяем, какой API использовать
      const apiUrl = newCount <= 3 ? apiFormNew : apiFormUsed;
      const isLimitExceeded = newCount > 3;
      
      const { $ym } = useNuxtApp()
      $ym('reachGoal', 'success-auto-kuzbass')
      
      const payload = {
        phone_number: clearPhone,
        full_name: formData.name || null,
        comment: comment.value || null,
        car_id: car ? car.id : null,
        brand: car ? car.brand : null,
        model: car ? car.model : null,
        price: car ? (car.min_price ?? car.price - car.sale ?? null) : null,
        send_form: 1,
        send_page: window.location.origin + window.location.pathname,
        source: `https://auto-kuzbass.ru/`,
        referrer: window.location.origin + window.location.pathname + (appStore.reffer || ''),
        entry: appStore.entry || null,
        ip: appStore.ip,
        dealer_id: 329,
        application_type_id: appType,
        is_duplicate: true,
      }

      const config = {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Domain': `https://auto-kuzbass.ru`,
        },
        withCredentials: true,
      }

      appStore.formLoading = true

      Promise.allSettled([
        axios.post(`${apiFormNew}`, payload, config),      // API №1
        axios.post(`${apiFormNew2}`, payload, config),     // API №2
      ]).then(results => {
        const [r1, r2] = results

        // берём orderId из первого успешного
        let orderId = null
        if (r1.status === 'fulfilled') orderId = r1.value.data
        else if (r2.status === 'fulfilled') orderId = r2.value.data

        if (orderId) {
          appStore.orderId = orderId
          if (car) yandexEcommercePurchase(orderId, car)
        }

        // логируем упавшие запросы
        if (r1.status === 'rejected') console.warn('API 1 error:', r1.reason)
        if (r2.status === 'rejected') console.warn('API 2 error:', r2.reason)

        appStore.formLoading = false
        navigateTo('/thank')
      })
    } else {
      localStorage.setItem(ipKey, '1');
      
      const { $ym } = useNuxtApp()
      $ym('reachGoal', 'success-auto-kuzbass')
      
      const payload = {
        phone_number: clearPhone,
        full_name: formData.name || null,
        comment: comment.value || null,
        car_id: car ? car.id : null,
        brand: car ? car.brand : null,
        model: car ? car.model : null,
        price: car ? (car.min_price ?? car.price - car.sale ?? null) : null,
        send_form: 1,
        send_page: window.location.origin + window.location.pathname,
        source: `https://auto-kuzbass.ru/`,
        referrer: window.location.origin + window.location.pathname + (appStore.reffer || ''),
        entry: appStore.entry || null,
        ip: appStore.ip,
        dealer_id: 329,
        application_type_id: appType,
        is_duplicate: true,
      }

      const config = {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Domain': `https://auto-kuzbass.ru`,
        },
        withCredentials: true,
      }

      appStore.formLoading = true

      Promise.allSettled([
        axios.post(`${apiFormNew}`, payload, config),      // API №1
        axios.post(`${apiFormNew2}`, payload, config),     // API №2
      ]).then(results => {
        const [r1, r2] = results

        // берём orderId из первого успешного
        let orderId = null
        if (r1.status === 'fulfilled') orderId = r1.value.data
        else if (r2.status === 'fulfilled') orderId = r2.value.data

        if (orderId) {
          appStore.orderId = orderId
          if (car) yandexEcommercePurchase(orderId, car)
        }

        // логируем упавшие запросы
        if (r1.status === 'rejected') console.warn('API 1 error:', r1.reason)
        if (r2.status === 'rejected') console.warn('API 2 error:', r2.reason)

        appStore.formLoading = false
        navigateTo('/success-auto-kuzbass')
      })
    }
  }
}


// import axios from 'axios'
// import { useAppStore } from '/stores/AppStore.js'
// import { apiFormNew, blackList } from "@/constants/";
// import { useNuxtApp } from '#imports'

// axios.defaults.withCredentials = true

// export default async function postForm(data, appType, car, category) {
//   const appStore = useAppStore()
//   const { $ym } = useNuxtApp()

//   try {
//     // 1. Подготовка данных формы
//     const formData = {
//       name: data.name || '',
//       phone: data.phone ? data.phone.replace(/\D/g, '') : '', // Очистка номера
//       comment: data.comment || ''
//     };

//     // 2. Проверка на черный список
//     if (blackList.some(blackListed => formData.phone.startsWith(blackListed))) {
//       await navigateTo('/thank');
//       return;
//     }

//     // 3. Подготовка данных для API
//     const postData = {
//       phone_number: formData.phone,
//       full_name: formData.name,
//       comment: formData.comment,
//       car_id: car?.id ? Number(car.id) : null,
//       brand: car?.brand || null,
//       model: car?.model || null,
//       price: car?.price ? Number(car.price) : null,
//       send_form: 1,
//       send_page: window.location.href,
//       source: 'https://auto-kuzbass.ru/',
//       referrer: document.referrer || window.location.href,
//       entry: appStore.entry || null,
//       ip: appStore.ip,
//       dealer_id: 272,
//       application_type_id: Number(appType) // Важно: преобразуем в число
//     };

//     console.log('Отправляемые данные:', postData);

//     // 4. Отправка в Яндекс.Метрику
//     if (typeof $ym === 'function') {
//       $ym('reachGoal', 'success');
//     }

//     // 5. Отправка запроса
//     appStore.formLoading = true;
//     const response = await axios.post(apiFormNew, postData, {
//       headers: {
//         'Content-Type': 'application/json',
//         'Domain': 'tmn-auto.ru'
//       },
//       withCredentials: true,
//       timeout: 10000
//     });

//     // 6. Обработка успешного ответа
//     appStore.orderId = response.data;
//     if (car) {
//       yandexEcommercePurchase(appStore.orderId, car);
//     }
//     await navigateTo('/success-tmn-auto.ru');
    
//   } catch (err) {
//     console.error('Полная ошибка:', {
//       message: err.message,
//       response: err.response?.data,
//       status: err.response?.status,
//       config: err.config
//     });
//     await navigateTo('/thank');
//   } finally {
//     appStore.formLoading = false;
//   }
// }